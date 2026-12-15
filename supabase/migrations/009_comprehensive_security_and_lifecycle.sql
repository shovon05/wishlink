-- 009_comprehensive_security_and_lifecycle.sql
-- Comprehensive security, privacy, schema, lifecycle, and least-privilege hardening.
-- Addresses:
-- - Revokes anon/broad table enumeration on profiles and wishlist_items
-- - Enforces server-side Surprise Mode redaction, profile visibility, and gifted-item filtering via RPCs
-- - Drops legacy plaintext access_token column and plaintext fallback comparisons
-- - Adds structured address columns, immutable address_snapshot & shared_fields on approval
-- - Adds gifter sent_by_gifter lifecycle state and gifter_email private storage
-- - Adds DB CHECK constraints (URLs, handle format, lengths, reserved 'public' word)
-- - Backfills onboarding_completed for pre-007 real handles
-- - Restricts sweep_expired_reservations and reserve_gift to service_role
-- - Adds private.rate_limits and multi-event email_events indexes

-- ============================================================
-- 1. PROFILES: SCHEMA, CONSTRAINTS, BACKFILL & LEAST-PRIVILEGE RLS
-- ============================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS bio TEXT,
    ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public',
    ADD COLUMN IF NOT EXISTS allow_indexing BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS accepting_gifts BOOLEAN NOT NULL DEFAULT TRUE;

-- Backfill onboarding_completed for real pre-007 accounts (only synthetic user_* remain un-onboarded)
UPDATE public.profiles
   SET onboarding_completed = TRUE
 WHERE onboarding_completed = FALSE
   AND username NOT LIKE 'user\_%' ESCAPE '\';

-- Update reserved handles constraint to include 'public' (aligned with lib/username-utils.ts)
ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_username_not_reserved;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_username_not_reserved
    CHECK (
        pg_catalog.lower(username) NOT IN (
            'admin', 'administrator', 'support', 'demo', 'api', 'system',
            'auth', 'login', 'logout', 'signup', 'register', 'settings',
            'dashboard', 'onboarding', 'wishlist', 'help', 'about',
            'privacy', 'terms', 'contact', 'notifications', 'reservations',
            'mfa-challenge', 'root', 'security', 'public'
        )
    );

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_username_format') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_username_format
            CHECK (username ~ '^[a-zA-Z0-9_]{3,30}$');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_visibility_check') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_visibility_check
            CHECK (visibility IN ('public', 'signed_in', 'private'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_pet_name_length') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_pet_name_length
            CHECK (pet_name IS NULL OR pg_catalog.char_length(pet_name) <= 80);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_bio_length') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_bio_length
            CHECK (bio IS NULL OR pg_catalog.char_length(bio) <= 300);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_locale_check') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_locale_check
            CHECK (preferred_locale IN ('en', 'bn'));
    END IF;
END $$;

-- Lock down profiles table: NEVER allow anon or cross-user PostgREST enumeration
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (
    username,
    pet_name,
    avatar_url,
    bio,
    surprise_mode,
    onboarding_completed,
    preferred_locale,
    visibility,
    allow_indexing,
    accepting_gifts
) ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Owners can view own profile" ON public.profiles;
CREATE POLICY "Owners can view own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = id);

-- ============================================================
-- 2. ADDRESSES: STRUCTURED FIELDS & CONSTRAINTS
-- ============================================================

ALTER TABLE public.addresses
    ADD COLUMN IF NOT EXISTS recipient_name TEXT,
    ADD COLUMN IF NOT EXISTS street_line_1 TEXT,
    ADD COLUMN IF NOT EXISTS street_line_2 TEXT,
    ADD COLUMN IF NOT EXISTS city TEXT,
    ADD COLUMN IF NOT EXISTS region TEXT,
    ADD COLUMN IF NOT EXISTS postal_code TEXT,
    ADD COLUMN IF NOT EXISTS country TEXT,
    ADD COLUMN IF NOT EXISTS phone TEXT,
    ADD COLUMN IF NOT EXISTS delivery_notes TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_full_address_length') THEN
        ALTER TABLE public.addresses
            ADD CONSTRAINT addresses_full_address_length
            CHECK (pg_catalog.char_length(full_address) <= 1000);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_label_length') THEN
        ALTER TABLE public.addresses
            ADD CONSTRAINT addresses_label_length
            CHECK (label IS NULL OR pg_catalog.char_length(label) <= 60);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_phone_length') THEN
        ALTER TABLE public.addresses
            ADD CONSTRAINT addresses_phone_length
            CHECK (phone IS NULL OR pg_catalog.char_length(phone) <= 30);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'addresses_delivery_notes_length') THEN
        ALTER TABLE public.addresses
            ADD CONSTRAINT addresses_delivery_notes_length
            CHECK (delivery_notes IS NULL OR pg_catalog.char_length(delivery_notes) <= 300);
    END IF;
END $$;

-- ============================================================
-- 3. WISHLIST ITEMS: PRIORITY, NOTES, CONSTRAINTS & LEAST-PRIVILEGE RLS
-- ============================================================

ALTER TABLE public.wishlist_items
    ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal',
    ADD COLUMN IF NOT EXISTS notes TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_priority_check') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_priority_check
            CHECK (priority IN ('most_wanted', 'normal', 'nice_to_have'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_product_url_http') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_product_url_http
            CHECK (product_url ~* '^https?://' AND pg_catalog.char_length(product_url) <= 2048);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_image_url_http') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_image_url_http
            CHECK (image_url IS NULL OR (image_url ~* '^https?://' AND pg_catalog.char_length(image_url) <= 2048));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_title_length') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_title_length
            CHECK (title IS NULL OR pg_catalog.char_length(title) <= 250);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_price_length') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_price_length
            CHECK (price IS NULL OR pg_catalog.char_length(price) <= 50);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wishlist_items_notes_length') THEN
        ALTER TABLE public.wishlist_items
            ADD CONSTRAINT wishlist_items_notes_length
            CHECK (notes IS NULL OR pg_catalog.char_length(notes) <= 500);
    END IF;
END $$;

-- Lock down wishlist_items table: public browsing uses redacted SECURITY DEFINER RPCs
REVOKE ALL ON TABLE public.wishlist_items FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wishlist_items TO authenticated;

DROP POLICY IF EXISTS "Wishlist items viewable by public" ON public.wishlist_items;
DROP POLICY IF EXISTS "Owners can view own wishlist items" ON public.wishlist_items;
CREATE POLICY "Owners can view own wishlist items"
    ON public.wishlist_items FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- ============================================================
-- 4. RESERVATIONS, SECRETS, RATE LIMITS & AUDIT EVENTS
-- ============================================================

ALTER TABLE public.gift_reservations
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS sent_note TEXT,
    ADD COLUMN IF NOT EXISTS shared_fields JSONB,
    ADD COLUMN IF NOT EXISTS address_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS disclosure_expires_at TIMESTAMPTZ;

ALTER TABLE public.gift_reservations
    DROP CONSTRAINT IF EXISTS gift_reservations_status_check;

ALTER TABLE public.gift_reservations
    ADD CONSTRAINT gift_reservations_status_check
    CHECK (status IN ('active', 'sent_by_gifter', 'completed', 'cancelled', 'expired'));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gift_reservations_gifter_contact_len') THEN
        ALTER TABLE public.gift_reservations
            ADD CONSTRAINT gift_reservations_gifter_contact_len
            CHECK (gifter_contact IS NULL OR pg_catalog.char_length(gifter_contact) <= 200);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gift_reservations_sent_note_len') THEN
        ALTER TABLE public.gift_reservations
            ADD CONSTRAINT gift_reservations_sent_note_len
            CHECK (sent_note IS NULL OR pg_catalog.char_length(sent_note) <= 300);
    END IF;
END $$;

-- Backfill any legacy secret rows that only had plaintext access_token before dropping the column
UPDATE private.gift_reservation_secrets
   SET token_hash = encode(extensions.digest(access_token::text, 'sha256'), 'hex')
 WHERE (token_hash IS NULL OR token_hash = '')
   AND access_token IS NOT NULL;

-- Drop legacy plaintext access_token column (DEC-003)
ALTER TABLE private.gift_reservation_secrets
    DROP COLUMN IF EXISTS access_token;

ALTER TABLE private.gift_reservation_secrets
    ADD COLUMN IF NOT EXISTS gifter_email TEXT;

-- Private rate limits table for serverless endpoints
CREATE TABLE IF NOT EXISTS private.rate_limits (
    key TEXT PRIMARY KEY,
    window_start TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    request_count INT NOT NULL DEFAULT 1
);

REVOKE ALL ON TABLE private.rate_limits FROM PUBLIC, anon, authenticated;

-- Privacy-safe disclosure audit log
CREATE TABLE IF NOT EXISTS private.disclosure_audit_logs (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    reservation_id UUID REFERENCES public.gift_reservations (id) ON DELETE CASCADE,
    owner_id UUID REFERENCES public.profiles (id) ON DELETE CASCADE,
    actor_role TEXT NOT NULL CHECK (actor_role IN ('owner', 'gifter', 'system')),
    event_type TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

REVOKE ALL ON TABLE private.disclosure_audit_logs FROM PUBLIC, anon, authenticated;

-- ============================================================
-- 5. EMAIL EVENTS: SUPPORT PER-RESERVATION IDEMPOTENCY
-- ============================================================

ALTER TABLE public.email_events
    ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.email_events
    ADD COLUMN IF NOT EXISTS reservation_id UUID REFERENCES public.gift_reservations (id) ON DELETE CASCADE;

DROP INDEX IF EXISTS public.email_events_user_event_idx;

CREATE UNIQUE INDEX IF NOT EXISTS email_events_welcome_unique_idx
    ON public.email_events (user_id, event_type)
    WHERE reservation_id IS NULL AND user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS email_events_reservation_unique_idx
    ON public.email_events (event_type, reservation_id)
    WHERE reservation_id IS NOT NULL;

-- ============================================================
-- 6. RATE LIMIT HELPER RPC (SERVICE ROLE ONLY)
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_rate_limit(
    p_key TEXT,
    p_max_requests INT,
    p_window_seconds INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_now TIMESTAMPTZ := pg_catalog.now();
    v_window_start TIMESTAMPTZ;
    v_count INT;
BEGIN
    IF p_key IS NULL OR pg_catalog.btrim(p_key) = '' THEN
        RETURN FALSE;
    END IF;

    INSERT INTO private.rate_limits (key, window_start, request_count)
    VALUES (p_key, v_now, 1)
    ON CONFLICT (key) DO UPDATE
    SET
        window_start = CASE
            WHEN private.rate_limits.window_start + (p_window_seconds || ' seconds')::INTERVAL <= v_now
            THEN v_now
            ELSE private.rate_limits.window_start
        END,
        request_count = CASE
            WHEN private.rate_limits.window_start + (p_window_seconds || ' seconds')::INTERVAL <= v_now
            THEN 1
            ELSE private.rate_limits.request_count + 1
        END
    RETURNING window_start, request_count INTO v_window_start, v_count;

    RETURN v_count <= p_max_requests;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) TO service_role;

-- ============================================================
-- 7. SAFE PUBLIC READ RPCS (VISIBILITY & SURPRISE REDACTION)
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_username_availability(
    p_username TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, '')));
    v_uid UUID := (SELECT auth.uid());
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF v_clean !~ '^[a-z0-9_]{3,30}$' OR v_clean LIKE 'user\_%' ESCAPE '\' THEN
        RETURN FALSE;
    END IF;

    IF v_clean IN (
        'admin', 'administrator', 'support', 'demo', 'api', 'system',
        'auth', 'login', 'logout', 'signup', 'register', 'settings',
        'dashboard', 'onboarding', 'wishlist', 'help', 'about',
        'privacy', 'terms', 'contact', 'notifications', 'reservations',
        'mfa-challenge', 'root', 'security', 'public'
    ) THEN
        RETURN FALSE;
    END IF;

    RETURN NOT EXISTS (
        SELECT 1
          FROM public.profiles p
         WHERE pg_catalog.lower(p.username) = v_clean
           AND p.id <> v_uid
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_username_availability(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_username_availability(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_public_profile_by_username(
    p_username TEXT
)
RETURNS TABLE (
    access_status TEXT,
    id UUID,
    username TEXT,
    pet_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    surprise_mode BOOLEAN,
    visibility TEXT,
    allow_indexing BOOLEAN,
    accepting_gifts BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, '')));
    v_viewer UUID := (SELECT auth.uid());
    v_row RECORD;
BEGIN
    IF v_clean = '' THEN
        RETURN;
    END IF;

    SELECT
        p.id,
        p.username,
        p.pet_name,
        p.avatar_url,
        p.bio,
        p.surprise_mode,
        p.visibility,
        p.allow_indexing,
        p.accepting_gifts
      INTO v_row
      FROM public.profiles p
     WHERE pg_catalog.lower(p.username) = v_clean
     LIMIT 1;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_row.visibility = 'private' AND v_viewer IS DISTINCT FROM v_row.id THEN
        RETURN QUERY SELECT
            'private'::TEXT,
            NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT,
            FALSE, 'private'::TEXT, FALSE, FALSE;
        RETURN;
    END IF;

    IF v_row.visibility = 'signed_in' AND v_viewer IS NULL THEN
        RETURN QUERY SELECT
            'requires_auth'::TEXT,
            NULL::UUID, v_row.username, v_row.pet_name, NULL::TEXT, NULL::TEXT,
            FALSE, 'signed_in'::TEXT, FALSE, FALSE;
        RETURN;
    END IF;

    RETURN QUERY SELECT
        'ok'::TEXT,
        v_row.id,
        v_row.username,
        v_row.pet_name,
        v_row.avatar_url,
        v_row.bio,
        v_row.surprise_mode,
        v_row.visibility,
        v_row.allow_indexing,
        v_row.accepting_gifts;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_profile_by_username(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile_by_username(TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_wishlist_items(
    p_username TEXT,
    p_limit INT DEFAULT 100,
    p_offset INT DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    title TEXT,
    image_url TEXT,
    price TEXT,
    price_amount NUMERIC(10, 2),
    price_currency TEXT,
    category TEXT,
    product_url TEXT,
    priority TEXT,
    status TEXT,
    total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, '')));
    v_viewer UUID := (SELECT auth.uid());
    v_profile RECORD;
    v_bounded_limit INT := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
    v_bounded_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
BEGIN
    SELECT p.id, p.surprise_mode, p.visibility
      INTO v_profile
      FROM public.profiles p
     WHERE pg_catalog.lower(p.username) = v_clean
     LIMIT 1;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_profile.visibility = 'private' AND v_viewer IS DISTINCT FROM v_profile.id THEN
        RETURN;
    END IF;

    IF v_profile.visibility = 'signed_in' AND v_viewer IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        wi.id,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN 'Surprise Gift (Reserved)'
            ELSE wi.title
        END AS title,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.image_url
        END AS image_url,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.price
        END AS price,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::NUMERIC(10, 2)
            ELSE wi.price_amount
        END AS price_amount,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.price_currency
        END AS price_currency,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN 'Surprise'
            ELSE wi.category
        END AS category,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.product_url
        END AS product_url,
        wi.priority,
        wi.status,
        COUNT(*) OVER() AS total_count
      FROM public.wishlist_items wi
     WHERE wi.user_id = v_profile.id
       AND wi.status IN ('available', 'reserved')
     ORDER BY
        CASE wi.priority WHEN 'most_wanted' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END ASC,
        wi.sort_order ASC,
        wi.created_at ASC
     LIMIT v_bounded_limit
    OFFSET v_bounded_offset;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_wishlist_items(TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_wishlist_items(TEXT, INT, INT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_gift_item(
    p_username TEXT,
    p_item_id UUID
)
RETURNS TABLE (
    id UUID,
    username TEXT,
    pet_name TEXT,
    accepting_gifts BOOLEAN,
    title TEXT,
    image_url TEXT,
    price TEXT,
    price_amount NUMERIC(10, 2),
    price_currency TEXT,
    category TEXT,
    product_url TEXT,
    priority TEXT,
    status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, '')));
    v_viewer UUID := (SELECT auth.uid());
    v_profile RECORD;
BEGIN
    IF p_item_id IS NULL OR v_clean = '' THEN
        RETURN;
    END IF;

    SELECT p.id, p.username, p.pet_name, p.surprise_mode, p.visibility, p.accepting_gifts
      INTO v_profile
      FROM public.profiles p
     WHERE pg_catalog.lower(p.username) = v_clean
     LIMIT 1;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_profile.visibility = 'private' AND v_viewer IS DISTINCT FROM v_profile.id THEN
        RETURN;
    END IF;

    IF v_profile.visibility = 'signed_in' AND v_viewer IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        wi.id,
        v_profile.username,
        v_profile.pet_name,
        v_profile.accepting_gifts,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN 'Surprise Gift (Reserved)'
            ELSE wi.title
        END AS title,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.image_url
        END AS image_url,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.price
        END AS price,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::NUMERIC(10, 2)
            ELSE wi.price_amount
        END AS price_amount,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.price_currency
        END AS price_currency,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN 'Surprise'
            ELSE wi.category
        END AS category,
        CASE
            WHEN v_profile.surprise_mode AND wi.status = 'reserved' THEN NULL::TEXT
            ELSE wi.product_url
        END AS product_url,
        wi.priority,
        wi.status
      FROM public.wishlist_items wi
     WHERE wi.id = p_item_id
       AND wi.user_id = v_profile.id
       AND wi.status IN ('available', 'reserved');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_gift_item(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_gift_item(TEXT, UUID) TO anon, authenticated, service_role;

-- ============================================================
-- 8. RESERVATION & LIFECYCLE RPCS
-- ============================================================

-- Revoke direct anon/authenticated reserve_gift so API route enforces IP rate limiting & Turnstile
DROP FUNCTION IF EXISTS public.reserve_gift(UUID, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.reserve_gift(UUID, BOOLEAN, TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.reserve_gift(
    p_wishlist_item_id UUID,
    p_is_anonymous BOOLEAN DEFAULT TRUE,
    p_gifter_contact TEXT DEFAULT NULL,
    p_gifter_email TEXT DEFAULT NULL,
    p_actor_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
    reservation_id UUID,
    access_token TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_owner_id UUID;
    v_item_status TEXT;
    v_accepting_gifts BOOLEAN;
    v_reservation_id UUID;
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_contact TEXT;
    v_email TEXT;
    v_recent_reservations INT;
    v_actor_uid UUID := COALESCE(p_actor_user_id, (SELECT auth.uid()));
BEGIN
    IF p_wishlist_item_id IS NULL OR p_is_anonymous IS NULL THEN
        RAISE EXCEPTION 'Item and anonymity selection are required.'
            USING ERRCODE = '22004';
    END IF;

    -- 1. Atomically lock and inspect item + owner settings
    SELECT wi.user_id, wi.status, p.accepting_gifts
      INTO v_owner_id, v_item_status, v_accepting_gifts
      FROM public.wishlist_items AS wi
      JOIN public.profiles AS p ON p.id = wi.user_id
     WHERE wi.id = p_wishlist_item_id
       FOR UPDATE OF wi;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Wishlist item does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF v_accepting_gifts IS FALSE THEN
        RAISE EXCEPTION 'This registry has temporarily paused new gift requests.'
            USING ERRCODE = '55000';
    END IF;

    -- Prevent reserving own wishlist item
    IF v_actor_uid IS NOT NULL AND v_owner_id = v_actor_uid THEN
        RAISE EXCEPTION 'You cannot reserve your own wishlist item.'
            USING ERRCODE = '42501';
    END IF;

    -- 2. Reclaim expired active reservation if applicable
    IF v_item_status = 'reserved' THEN
        UPDATE public.gift_reservations
           SET status = 'expired',
               shared_address_id = NULL,
               address_snapshot = NULL,
               shared_fields = NULL
         WHERE wishlist_item_id = p_wishlist_item_id
           AND status = 'active'
           AND expires_at <= pg_catalog.now();

        IF FOUND THEN
            UPDATE public.wishlist_items
               SET status = 'available'
             WHERE id = p_wishlist_item_id;
            v_item_status := 'available';
        ELSE
            RAISE EXCEPTION 'This gift is already reserved by someone else.'
                USING ERRCODE = '55000';
        END IF;
    END IF;

    IF v_item_status <> 'available' THEN
        RAISE EXCEPTION 'This gift is no longer available for reservation.'
            USING ERRCODE = '55000';
    END IF;

    -- 3. Per-owner burst limit
    SELECT COUNT(*)
      INTO v_recent_reservations
      FROM public.gift_reservations r
      JOIN public.wishlist_items wi ON wi.id = r.wishlist_item_id
     WHERE wi.user_id = v_owner_id
       AND r.reserved_at > (pg_catalog.now() - INTERVAL '15 minutes')
       AND r.status = 'active';

    IF v_recent_reservations >= 10 THEN
        RAISE EXCEPTION 'Too many recent reservations. Please wait a few minutes before trying again.'
            USING ERRCODE = '54000';
    END IF;

    -- 4. Contact and optional email validation
    IF p_is_anonymous THEN
        v_contact := NULL;
    ELSE
        v_contact := NULLIF(pg_catalog.btrim(p_gifter_contact), '');
        IF v_contact IS NULL THEN
            RAISE EXCEPTION 'Contact name or note is required for non-anonymous reservations.'
                USING ERRCODE = '22023';
        END IF;
        IF pg_catalog.char_length(v_contact) > 200 THEN
            RAISE EXCEPTION 'Contact note is too long (maximum 200 characters).'
                USING ERRCODE = '22023';
        END IF;
    END IF;

    v_email := NULLIF(pg_catalog.lower(pg_catalog.btrim(p_gifter_email)), '');
    IF v_email IS NOT NULL AND (pg_catalog.char_length(v_email) > 254 OR v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') THEN
        RAISE EXCEPTION 'Please provide a valid email address for status updates.'
            USING ERRCODE = '22023';
    END IF;

    -- 5. Cryptographic token generation (7-day pending window)
    v_reservation_id := pg_catalog.gen_random_uuid();
    v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');

    INSERT INTO public.gift_reservations (
        id,
        wishlist_item_id,
        is_anonymous,
        gifter_contact,
        shared_address_id,
        status,
        expires_at,
        reserved_at
    )
    VALUES (
        v_reservation_id,
        p_wishlist_item_id,
        p_is_anonymous,
        v_contact,
        NULL,
        'active',
        pg_catalog.now() + INTERVAL '7 days',
        pg_catalog.now()
    );

    INSERT INTO private.gift_reservation_secrets (
        reservation_id,
        token_hash,
        gifter_email
    )
    VALUES (
        v_reservation_id,
        v_token_hash,
        v_email
    );

    UPDATE public.wishlist_items
       SET status = 'reserved'
     WHERE id = p_wishlist_item_id;

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type, metadata
    )
    VALUES (
        v_reservation_id, v_owner_id, 'gifter', 'reservation_created',
        jsonb_build_object('is_anonymous', p_is_anonymous, 'has_email', v_email IS NOT NULL)
    );

    RETURN QUERY SELECT v_reservation_id, v_raw_token;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reserve_gift(UUID, BOOLEAN, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_gift(UUID, BOOLEAN, TEXT, TEXT, UUID) TO service_role;

-- Approve Gift Disclosure: captures immutable snapshot of owner-selected fields + bounded duration (3-30 days)
DROP FUNCTION IF EXISTS public.approve_gift_disclosure(UUID, UUID);
DROP FUNCTION IF EXISTS public.approve_gift_disclosure(UUID, UUID, JSONB, INT);

CREATE OR REPLACE FUNCTION public.approve_gift_disclosure(
    p_reservation_id UUID,
    p_address_id UUID,
    p_shared_fields JSONB DEFAULT '{"recipient_name": true, "street_address": true, "phone": true, "delivery_notes": true}'::jsonb,
    p_duration_days INT DEFAULT 14
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item_id UUID;
    v_owner_id UUID;
    v_reservation_status TEXT;
    v_expires_at TIMESTAMPTZ;
    v_addr RECORD;
    v_user_id UUID;
    v_duration INT;
    v_fields JSONB;
    v_share_name BOOLEAN;
    v_share_phone BOOLEAN;
    v_share_notes BOOLEAN;
    v_lines TEXT[];
    v_city_line TEXT;
    v_compiled TEXT;
    v_snapshot JSONB;
    v_disclosure_expires TIMESTAMPTZ;
BEGIN
    v_user_id := (SELECT auth.uid());
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- MFA AAL2 requirement check if owner has verified MFA factors
    IF EXISTS (
        SELECT 1 FROM auth.mfa_factors
        WHERE user_id = v_user_id
          AND status = 'verified'
    ) AND (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
        RAISE EXCEPTION 'MFA verification required (AAL2 assurance level needed) to approve address disclosure.'
            USING ERRCODE = '42501';
    END IF;

    v_duration := LEAST(GREATEST(COALESCE(p_duration_days, 14), 3), 30);

    v_fields := COALESCE(
        p_shared_fields,
        '{"recipient_name": true, "street_address": true, "phone": true, "delivery_notes": true}'::jsonb
    );
    v_share_name := COALESCE((v_fields->>'recipient_name')::BOOLEAN, TRUE);
    v_share_phone := COALESCE((v_fields->>'phone')::BOOLEAN, TRUE);
    v_share_notes := COALESCE((v_fields->>'delivery_notes')::BOOLEAN, TRUE);

    -- Lock item + reservation in canonical order
    SELECT r.wishlist_item_id
      INTO v_item_id
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can approve address disclosure.' USING ERRCODE = '42501';
    END IF;

    SELECT r.status, r.expires_at
      INTO v_reservation_status, v_expires_at
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id
       FOR UPDATE;

    IF v_reservation_status <> 'active' THEN
        RAISE EXCEPTION 'Cannot approve an inactive, cancelled, or completed reservation.' USING ERRCODE = '55000';
    END IF;

    IF v_expires_at <= pg_catalog.now() THEN
        UPDATE public.gift_reservations
           SET status = 'expired',
               shared_address_id = NULL,
               address_snapshot = NULL,
               shared_fields = NULL
         WHERE id = p_reservation_id;

        UPDATE public.wishlist_items
           SET status = 'available'
         WHERE id = v_item_id
           AND status = 'reserved';

        RAISE EXCEPTION 'Cannot approve an expired reservation.' USING ERRCODE = '55000';
    END IF;

    -- Fetch selected address owned by user
    SELECT *
      INTO v_addr
      FROM public.addresses a
     WHERE a.id = p_address_id
       AND a.user_id = v_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected delivery address does not exist or does not belong to you.' USING ERRCODE = '42501';
    END IF;

    -- Build immutable formatted address snapshot using ONLY selected fields
    IF v_addr.street_line_1 IS NOT NULL AND pg_catalog.btrim(v_addr.street_line_1) <> '' THEN
        v_lines := ARRAY[]::TEXT[];
        IF v_share_name AND v_addr.recipient_name IS NOT NULL AND pg_catalog.btrim(v_addr.recipient_name) <> '' THEN
            v_lines := v_lines || ('Attn: ' || pg_catalog.btrim(v_addr.recipient_name));
        END IF;
        v_lines := v_lines || pg_catalog.btrim(v_addr.street_line_1);
        IF v_addr.street_line_2 IS NOT NULL AND pg_catalog.btrim(v_addr.street_line_2) <> '' THEN
            v_lines := v_lines || pg_catalog.btrim(v_addr.street_line_2);
        END IF;
        v_city_line := pg_catalog.array_to_string(
            ARRAY(
                SELECT x FROM pg_catalog.unnest(ARRAY[
                    NULLIF(pg_catalog.btrim(v_addr.city), ''),
                    NULLIF(pg_catalog.btrim(v_addr.region), ''),
                    NULLIF(pg_catalog.btrim(v_addr.postal_code), '')
                ]) AS x WHERE x IS NOT NULL
            ),
            ', '
        );
        IF v_city_line <> '' THEN
            v_lines := v_lines || v_city_line;
        END IF;
        IF v_addr.country IS NOT NULL AND pg_catalog.btrim(v_addr.country) <> '' THEN
            v_lines := v_lines || pg_catalog.btrim(v_addr.country);
        END IF;
        IF v_share_phone AND v_addr.phone IS NOT NULL AND pg_catalog.btrim(v_addr.phone) <> '' THEN
            v_lines := v_lines || ('Tel: ' || pg_catalog.btrim(v_addr.phone));
        END IF;
        IF v_share_notes AND v_addr.delivery_notes IS NOT NULL AND pg_catalog.btrim(v_addr.delivery_notes) <> '' THEN
            v_lines := v_lines || ('Instructions: ' || pg_catalog.btrim(v_addr.delivery_notes));
        END IF;
        v_compiled := pg_catalog.array_to_string(v_lines, E'\n');
    ELSE
        -- Legacy unstructured address fallback: filter Attn/Tel lines if deselected
        v_compiled := v_addr.full_address;
        IF NOT v_share_name THEN
            v_compiled := pg_catalog.regexp_replace(v_compiled, '(?m)^Attn:.*\n?', '', 'g');
        END IF;
        IF NOT v_share_phone THEN
            v_compiled := pg_catalog.regexp_replace(v_compiled, '(?m)\n?^Tel:.*$', '', 'gm');
        END IF;
        v_compiled := pg_catalog.btrim(v_compiled, E'\n ');
    END IF;

    v_snapshot := jsonb_build_object(
        'label', COALESCE(v_addr.label, 'Destination Address'),
        'recipient_name', CASE WHEN v_share_name THEN v_addr.recipient_name ELSE NULL END,
        'street_line_1', v_addr.street_line_1,
        'street_line_2', v_addr.street_line_2,
        'city', v_addr.city,
        'region', v_addr.region,
        'postal_code', v_addr.postal_code,
        'country', v_addr.country,
        'phone', CASE WHEN v_share_phone THEN v_addr.phone ELSE NULL END,
        'delivery_notes', CASE WHEN v_share_notes THEN v_addr.delivery_notes ELSE NULL END,
        'formatted_address', v_compiled
    );

    v_disclosure_expires := pg_catalog.now() + (v_duration || ' days')::INTERVAL;

    UPDATE public.gift_reservations
       SET shared_address_id = p_address_id,
           shared_fields = jsonb_build_object(
               'recipient_name', v_share_name,
               'street_address', TRUE,
               'phone', v_share_phone,
               'delivery_notes', v_share_notes
           ),
           address_snapshot = v_snapshot,
           disclosed_at = pg_catalog.now(),
           disclosure_expires_at = v_disclosure_expires,
           expires_at = v_disclosure_expires,
           revoked_at = NULL
     WHERE id = p_reservation_id;

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type, metadata
    )
    VALUES (
        p_reservation_id, v_user_id, 'owner', 'disclosure_approved',
        jsonb_build_object('duration_days', v_duration, 'shared_fields', v_fields)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_gift_disclosure(UUID, UUID, JSONB, INT) TO authenticated;

-- Revoke Gift Address Disclosure (immediately clears snapshot & pointer)
CREATE OR REPLACE FUNCTION public.revoke_gift_disclosure(
    p_reservation_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item_id UUID;
    v_owner_id UUID;
    v_user_id UUID := (SELECT auth.uid());
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT r.wishlist_item_id
      INTO v_item_id
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can revoke disclosure.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.gift_reservations
       SET shared_address_id = NULL,
           address_snapshot = NULL,
           shared_fields = NULL,
           revoked_at = pg_catalog.now()
     WHERE id = p_reservation_id;

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type
    )
    VALUES (
        p_reservation_id, v_user_id, 'owner', 'disclosure_revoked'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.revoke_gift_disclosure(UUID) TO authenticated;

-- Gifter marks gift as sent (token-verified, called via /api/reservations/[id]/sent)
CREATE OR REPLACE FUNCTION public.mark_gift_sent(
    p_reservation_id UUID,
    p_access_token TEXT,
    p_sent_note TEXT DEFAULT NULL
)
RETURNS TABLE (
    owner_id UUID,
    item_title TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_res RECORD;
    v_note TEXT;
    v_token_hash TEXT;
BEGIN
    IF p_reservation_id IS NULL OR p_access_token IS NULL OR pg_catalog.btrim(p_access_token) = '' THEN
        RAISE EXCEPTION 'Invalid reservation ticket.' USING ERRCODE = '42501';
    END IF;

    v_token_hash := encode(extensions.digest(p_access_token, 'sha256'), 'hex');
    v_note := NULLIF(pg_catalog.btrim(p_sent_note), '');
    IF v_note IS NOT NULL AND pg_catalog.char_length(v_note) > 300 THEN
        RAISE EXCEPTION 'Shipping note must be 300 characters or fewer.' USING ERRCODE = '22023';
    END IF;

    SELECT r.id, r.status, r.expires_at, r.revoked_at, r.shared_address_id, r.address_snapshot,
           wi.id AS item_id, wi.user_id AS owner_id, wi.title AS item_title
      INTO v_res
      FROM public.gift_reservations r
      JOIN private.gift_reservation_secrets s ON s.reservation_id = r.id
      JOIN public.wishlist_items wi ON wi.id = r.wishlist_item_id
     WHERE r.id = p_reservation_id
       AND s.token_hash = v_token_hash
       FOR UPDATE OF r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid reservation ticket.' USING ERRCODE = '42501';
    END IF;

    IF v_res.status = 'sent_by_gifter' THEN
        RETURN QUERY SELECT v_res.owner_id, v_res.item_title;
        RETURN;
    END IF;

    IF v_res.status <> 'active' THEN
        RAISE EXCEPTION 'Reservation is no longer active.' USING ERRCODE = '55000';
    END IF;

    IF v_res.expires_at <= pg_catalog.now() THEN
        RAISE EXCEPTION 'Reservation has expired.' USING ERRCODE = '55000';
    END IF;

    IF v_res.revoked_at IS NOT NULL OR (v_res.address_snapshot IS NULL AND v_res.shared_address_id IS NULL) THEN
        RAISE EXCEPTION 'Address disclosure must be approved before marking sent.' USING ERRCODE = '55000';
    END IF;

    -- Transition to sent_by_gifter and seal address snapshot immediately
    UPDATE public.gift_reservations
       SET status = 'sent_by_gifter',
           sent_at = pg_catalog.now(),
           sent_note = v_note,
           shared_address_id = NULL,
           address_snapshot = NULL,
           shared_fields = NULL,
           expires_at = GREATEST(expires_at, pg_catalog.now() + INTERVAL '14 days')
     WHERE id = p_reservation_id;

    INSERT INTO public.notifications (
        user_id, reservation_id, notification_type
    )
    VALUES (
        v_res.owner_id, p_reservation_id, 'gift_sent'
    );

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type
    )
    VALUES (
        p_reservation_id, v_res.owner_id, 'gifter', 'marked_sent'
    );

    RETURN QUERY SELECT v_res.owner_id, v_res.item_title;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_gift_sent(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_gift_sent(UUID, TEXT, TEXT) TO service_role;

-- Update complete_gift_reservation to allow active or sent_by_gifter and purge PII
CREATE OR REPLACE FUNCTION public.complete_gift_reservation(
    p_reservation_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item_id UUID;
    v_owner_id UUID;
    v_reservation_status TEXT;
    v_user_id UUID := (SELECT auth.uid());
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT r.wishlist_item_id INTO v_item_id
      FROM public.gift_reservations AS r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation does not exist.' USING ERRCODE = 'P0002';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items AS wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Wishlist item does not exist.' USING ERRCODE = '23503';
    END IF;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can complete a gift.' USING ERRCODE = '42501';
    END IF;

    SELECT r.status INTO v_reservation_status
      FROM public.gift_reservations AS r
     WHERE r.id = p_reservation_id
       AND r.wishlist_item_id = v_item_id
       FOR UPDATE;

    IF NOT FOUND OR v_reservation_status NOT IN ('active', 'sent_by_gifter') THEN
        RAISE EXCEPTION 'Reservation is not active.' USING ERRCODE = '55000';
    END IF;

    UPDATE public.gift_reservations
       SET status = 'completed',
           completed_at = pg_catalog.now(),
           shared_address_id = NULL,
           address_snapshot = NULL,
           shared_fields = NULL
     WHERE id = p_reservation_id;

    UPDATE private.gift_reservation_secrets
       SET gifter_email = NULL
     WHERE reservation_id = p_reservation_id;

    UPDATE public.wishlist_items
       SET status = 'gifted'
     WHERE id = v_item_id AND status = 'reserved';

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type
    )
    VALUES (
        p_reservation_id, v_owner_id, 'owner', 'completed_received'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_gift_reservation(UUID) TO authenticated;

-- Update cancel_gift_reservation & decline_gift_reservation to clear snapshots and purge gifter_email
CREATE OR REPLACE FUNCTION public.cancel_gift_reservation(
    p_reservation_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item_id UUID;
    v_owner_id UUID;
    v_reservation_status TEXT;
    v_user_id UUID := (SELECT auth.uid());
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT r.wishlist_item_id INTO v_item_id
      FROM public.gift_reservations AS r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation does not exist.' USING ERRCODE = 'P0002';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items AS wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Wishlist item does not exist.' USING ERRCODE = '23503';
    END IF;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can cancel reservations.' USING ERRCODE = '42501';
    END IF;

    SELECT r.status INTO v_reservation_status
      FROM public.gift_reservations AS r
     WHERE r.id = p_reservation_id
       AND r.wishlist_item_id = v_item_id
       FOR UPDATE;

    IF NOT FOUND OR v_reservation_status NOT IN ('active', 'sent_by_gifter') THEN
        RAISE EXCEPTION 'Reservation is not active.' USING ERRCODE = '55000';
    END IF;

    UPDATE public.gift_reservations
       SET status = 'cancelled',
           cancelled_at = pg_catalog.now(),
           shared_address_id = NULL,
           address_snapshot = NULL,
           shared_fields = NULL
     WHERE id = p_reservation_id;

    UPDATE private.gift_reservation_secrets
       SET gifter_email = NULL
     WHERE reservation_id = p_reservation_id;

    UPDATE public.wishlist_items
       SET status = 'available'
     WHERE id = v_item_id AND status = 'reserved';

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type
    )
    VALUES (
        p_reservation_id, v_owner_id, 'owner', 'cancelled'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_gift_reservation(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.decline_gift_reservation(
    p_reservation_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item_id UUID;
    v_owner_id UUID;
    v_status TEXT;
    v_user_id UUID := (SELECT auth.uid());
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT r.wishlist_item_id
      INTO v_item_id
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Wishlist item does not exist.' USING ERRCODE = '23503';
    END IF;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can decline reservations.' USING ERRCODE = '42501';
    END IF;

    SELECT r.status
      INTO v_status
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id
       AND r.wishlist_item_id = v_item_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    IF v_status <> 'active' THEN
        RAISE EXCEPTION 'Cannot decline a reservation that is already %.', v_status USING ERRCODE = '55000';
    END IF;

    UPDATE public.gift_reservations
       SET status = 'cancelled',
           cancelled_at = pg_catalog.now(),
           shared_address_id = NULL,
           address_snapshot = NULL,
           shared_fields = NULL
     WHERE id = p_reservation_id;

    UPDATE private.gift_reservation_secrets
       SET gifter_email = NULL
     WHERE reservation_id = p_reservation_id;

    UPDATE public.wishlist_items
       SET status = 'available'
     WHERE id = v_item_id
       AND status = 'reserved';

    INSERT INTO private.disclosure_audit_logs (
        reservation_id, owner_id, actor_role, event_type
    )
    VALUES (
        p_reservation_id, v_owner_id, 'owner', 'declined'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.decline_gift_reservation(UUID) TO authenticated;

-- Hash-only get_shared_address reading snapshot first
CREATE OR REPLACE FUNCTION public.get_shared_address(
    p_reservation_id UUID,
    p_access_token TEXT
)
RETURNS TABLE (
    address_label TEXT,
    full_address TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_reservation_id IS NULL OR p_access_token IS NULL OR pg_catalog.btrim(p_access_token) = '' THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        COALESCE(r.address_snapshot->>'label', a.label)::TEXT AS address_label,
        COALESCE(r.address_snapshot->>'formatted_address', a.full_address)::TEXT AS full_address
      FROM public.gift_reservations AS r
      JOIN private.gift_reservation_secrets AS s
        ON s.reservation_id = r.id
      LEFT JOIN public.addresses AS a
        ON a.id = r.shared_address_id
      JOIN public.wishlist_items AS wi
        ON wi.id = r.wishlist_item_id
     WHERE r.id = p_reservation_id
       AND s.token_hash = encode(extensions.digest(p_access_token, 'sha256'), 'hex')
       AND r.status = 'active'
       AND r.revoked_at IS NULL
       AND r.expires_at > pg_catalog.now()
       AND (r.address_snapshot IS NOT NULL OR (r.shared_address_id IS NOT NULL AND a.user_id = wi.user_id));
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_address(UUID, TEXT) TO anon, authenticated, service_role;

-- Granular hash-only ticket status returning item details + immutable address snapshot
DROP FUNCTION IF EXISTS public.get_reservation_ticket_status(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.get_reservation_ticket_status(
    p_reservation_id UUID,
    p_access_token TEXT
)
RETURNS TABLE (
    ticket_state TEXT,
    address_label TEXT,
    full_address TEXT,
    address_snapshot JSONB,
    shared_fields JSONB,
    expires_at TIMESTAMPTZ,
    disclosure_expires_at TIMESTAMPTZ,
    disclosed_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    item_id UUID,
    item_title TEXT,
    item_image_url TEXT,
    item_price TEXT,
    item_price_amount NUMERIC(10, 2),
    item_price_currency TEXT,
    item_product_url TEXT,
    recipient_name TEXT,
    recipient_username TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_reservation_id IS NULL
       OR p_access_token IS NULL
       OR pg_catalog.btrim(p_access_token) = '' THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        CASE
            WHEN r.status = 'completed' THEN 'completed'
            WHEN r.status = 'cancelled' THEN 'cancelled'
            WHEN r.status = 'sent_by_gifter' THEN 'sent_by_gifter'
            WHEN r.status = 'expired'
              OR (r.status = 'active' AND r.expires_at <= pg_catalog.now()) THEN 'expired'
            WHEN r.status = 'active'
             AND r.revoked_at IS NULL
             AND (r.address_snapshot IS NOT NULL OR (r.shared_address_id IS NOT NULL AND a.id IS NOT NULL)) THEN 'approved'
            WHEN r.status = 'active'
             AND r.revoked_at IS NOT NULL THEN 'revoked'
            ELSE 'pending_approval'
        END::TEXT AS ticket_state,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.revoked_at IS NULL
             AND (r.address_snapshot IS NOT NULL OR (r.shared_address_id IS NOT NULL AND a.id IS NOT NULL))
            THEN COALESCE(r.address_snapshot->>'label', a.label, 'Destination Address')
            ELSE NULL::TEXT
        END AS address_label,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.revoked_at IS NULL
             AND (r.address_snapshot IS NOT NULL OR (r.shared_address_id IS NOT NULL AND a.id IS NOT NULL))
            THEN COALESCE(r.address_snapshot->>'formatted_address', a.full_address)
            ELSE NULL::TEXT
        END AS full_address,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.revoked_at IS NULL
             AND r.address_snapshot IS NOT NULL
            THEN r.address_snapshot
            ELSE NULL::JSONB
        END AS address_snapshot,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.revoked_at IS NULL
            THEN r.shared_fields
            ELSE NULL::JSONB
        END AS shared_fields,
        r.expires_at,
        r.disclosure_expires_at,
        r.disclosed_at,
        r.sent_at,
        wi.id AS item_id,
        wi.title AS item_title,
        wi.image_url AS item_image_url,
        wi.price AS item_price,
        wi.price_amount AS item_price_amount,
        wi.price_currency AS item_price_currency,
        wi.product_url AS item_product_url,
        COALESCE(p.pet_name, p.username) AS recipient_name,
        p.username AS recipient_username
      FROM public.gift_reservations AS r
      JOIN private.gift_reservation_secrets AS s
        ON s.reservation_id = r.id
      JOIN public.wishlist_items AS wi
        ON wi.id = r.wishlist_item_id
      JOIN public.profiles AS p
        ON p.id = wi.user_id
      LEFT JOIN public.addresses AS a
        ON a.id = r.shared_address_id
       AND a.user_id = wi.user_id
     WHERE r.id = p_reservation_id
       AND s.token_hash = encode(extensions.digest(p_access_token, 'sha256'), 'hex');
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_reservation_ticket_status(UUID, TEXT) TO anon, authenticated, service_role;

-- Restrict sweep_expired_reservations to service_role / pg_cron ONLY (no global DoS by authenticated users)
CREATE OR REPLACE FUNCTION public.sweep_expired_reservations()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_expired_count INT;
BEGIN
    WITH expired AS (
        UPDATE public.gift_reservations
           SET status = 'expired',
               shared_address_id = NULL,
               address_snapshot = NULL,
               shared_fields = NULL
         WHERE status = 'active'
           AND expires_at <= pg_catalog.now()
        RETURNING id, wishlist_item_id
    ),
    purged_secrets AS (
        UPDATE private.gift_reservation_secrets s
           SET gifter_email = NULL
          FROM expired
         WHERE s.reservation_id = expired.id
    )
    UPDATE public.wishlist_items wi
       SET status = 'available'
      FROM expired
     WHERE wi.id = expired.wishlist_item_id
       AND wi.status = 'reserved';

    GET DIAGNOSTICS v_expired_count = ROW_COUNT;
    RETURN v_expired_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sweep_expired_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sweep_expired_reservations() TO service_role;

-- Service-role only helper to retrieve optional gifter email from private schema for status emails
CREATE OR REPLACE FUNCTION public.get_reservation_gifter_email(
    p_reservation_id UUID
)
RETURNS TABLE (
    gifter_email TEXT,
    item_title TEXT,
    recipient_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.gifter_email,
        wi.title AS item_title,
        COALESCE(p.pet_name, p.username) AS recipient_name
      FROM public.gift_reservations r
      JOIN private.gift_reservation_secrets s ON s.reservation_id = r.id
      JOIN public.wishlist_items wi ON wi.id = r.wishlist_item_id
      JOIN public.profiles p ON p.id = wi.user_id
     WHERE r.id = p_reservation_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_reservation_gifter_email(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_reservation_gifter_email(UUID) TO service_role;
