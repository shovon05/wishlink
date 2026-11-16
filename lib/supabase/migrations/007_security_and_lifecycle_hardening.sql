-- 007_security_and_lifecycle_hardening.sql
-- Wishlink Security, Lifecycle, Schema & Privilege Hardening Migration
-- Complies with:
-- 3.1: Canonical address priority ordering, transactional set_default_address & reorder_addresses RPCs
-- 3.2: Least privilege database access, locked down profiles & wishlist_items RLS
-- 3.3: Privilege restriction: revokes excessive table/function grants from 006
-- 3.4: AAL2 verification for sensitive owner address operations
-- 3.5: Reservation lifecycle state machine hardening (reject expired approvals, concurrency safety)
-- 3.6: Automated reservation expiry scheduling
-- 4.0: Idempotent email events table for welcome email delivery

-- ============================================================
-- 1. ADDRESS SCHEMA & TRANSACTIONAL RPCS (Section 3.1 & 3.4)
-- ============================================================

-- Ensure priority index exists
CREATE INDEX IF NOT EXISTS addresses_user_priority_idx ON public.addresses (user_id, priority);

-- Transactional RPC: Reorder addresses atomically
CREATE OR REPLACE FUNCTION public.reorder_addresses(
    p_address_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_mismatched_count INT;
BEGIN
    v_user_id := (SELECT auth.uid());
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- MFA AAL2 requirement check for address management if MFA is enrolled
    IF EXISTS (
        SELECT 1 FROM auth.mfa_factors
        WHERE user_id = v_user_id
          AND status = 'verified'
    ) AND (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
        RAISE EXCEPTION 'MFA verification required (AAL2 assurance level needed).' USING ERRCODE = '42501';
    END IF;

    IF p_address_ids IS NULL OR pg_catalog.array_length(p_address_ids, 1) = 0 THEN
        RETURN;
    END IF;

    -- Verify that all addresses belong to authenticated user
    SELECT COUNT(*)
      INTO v_mismatched_count
      FROM public.addresses a
     WHERE a.id = ANY(p_address_ids)
       AND a.user_id <> v_user_id;

    IF v_mismatched_count > 0 THEN
        RAISE EXCEPTION 'Unauthorized address in reorder list.' USING ERRCODE = '42501';
    END IF;

    -- Atomically update priority based on array ordinal position
    UPDATE public.addresses AS a
       SET priority = pos.idx - 1
      FROM pg_catalog.unnest(p_address_ids) WITH ORDINALITY AS pos(id, idx)
     WHERE a.id = pos.id
       AND a.user_id = v_user_id;
END;
$$;

-- Transactional RPC: Set single default address
CREATE OR REPLACE FUNCTION public.set_default_address(
    p_address_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_addr_exists BOOLEAN;
BEGIN
    v_user_id := (SELECT auth.uid());
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- MFA AAL2 requirement check if user has enrolled MFA
    IF EXISTS (
        SELECT 1 FROM auth.mfa_factors
        WHERE user_id = v_user_id
          AND status = 'verified'
    ) AND (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
        RAISE EXCEPTION 'MFA verification required (AAL2 assurance level needed).' USING ERRCODE = '42501';
    END IF;

    -- Verify address belongs to user
    SELECT EXISTS (
        SELECT 1 FROM public.addresses
        WHERE id = p_address_id
          AND user_id = v_user_id
    ) INTO v_addr_exists;

    IF NOT v_addr_exists THEN
        RAISE EXCEPTION 'Address not found or unauthorized.' USING ERRCODE = '42501';
    END IF;

    -- Atomically set this address as default and others to false
    UPDATE public.addresses
       SET is_default = (id = p_address_id)
     WHERE user_id = v_user_id;
END;
$$;

-- Trigger: Automatically maintain single default address invariant
CREATE OR REPLACE FUNCTION public.maintain_default_address_invariant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_has_default BOOLEAN;
    v_top_address_id UUID;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_user_id := OLD.user_id;
        -- If deleted address was default, promote next available address
        IF OLD.is_default THEN
            SELECT id INTO v_top_address_id
              FROM public.addresses
             WHERE user_id = v_user_id
             ORDER BY priority ASC, created_at ASC
             LIMIT 1;

            IF v_top_address_id IS NOT NULL THEN
                UPDATE public.addresses
                   SET is_default = TRUE
                 WHERE id = v_top_address_id;
            END IF;
        END IF;
        RETURN OLD;
    ELSE
        v_user_id := NEW.user_id;
        -- If inserted or updated as default, unset other defaults
        IF NEW.is_default THEN
            UPDATE public.addresses
               SET is_default = FALSE
             WHERE user_id = v_user_id
               AND id <> NEW.id;
        ELSE
            -- If not default, verify user has at least one default
            SELECT EXISTS (
                SELECT 1 FROM public.addresses
                 WHERE user_id = v_user_id
                   AND is_default = TRUE
                   AND id <> NEW.id
            ) INTO v_has_default;

            IF NOT v_has_default THEN
                -- If this is the only address, force it to be default
                NEW.is_default := TRUE;
            END IF;
        END IF;
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_maintain_default_address ON public.addresses;
CREATE TRIGGER trg_maintain_default_address
    BEFORE INSERT OR UPDATE OR DELETE ON public.addresses
    FOR EACH ROW
    EXECUTE FUNCTION public.maintain_default_address_invariant();

-- ============================================================
-- 2. PROFILES & ONBOARDING HARDENING (Section 8.0 & 9.0)
-- ============================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS preferred_locale TEXT NOT NULL DEFAULT 'en';

-- Enforce reserved words at database constraint level
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'profiles_username_not_reserved'
    ) THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_username_not_reserved
            CHECK (
                pg_catalog.lower(username) NOT IN (
                    'admin', 'administrator', 'support', 'demo', 'api', 'system',
                    'auth', 'login', 'logout', 'signup', 'register', 'settings',
                    'dashboard', 'onboarding', 'wishlist', 'help', 'about',
                    'privacy', 'terms', 'contact', 'notifications', 'reservations',
                    'mfa-challenge', 'root', 'security'
                )
            );
    END IF;
END $$;

-- Update auth profile creation trigger to prevent email local-part leaking
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_raw_username TEXT;
    v_base_username TEXT;
    v_candidate_username TEXT;
    v_suffix INT := 0;
    v_random_suffix TEXT;
BEGIN
    v_raw_username := NEW.raw_user_meta_data ->> 'user_name';
    IF v_raw_username IS NULL OR pg_catalog.btrim(v_raw_username) = '' THEN
        v_raw_username := NEW.raw_user_meta_data ->> 'preferred_username';
    END IF;

    -- If no user-defined username in metadata, generate a neutral placeholder handle
    -- Do NOT use email local-part to prevent disclosing private email addresses
    IF v_raw_username IS NULL OR pg_catalog.btrim(v_raw_username) = '' THEN
        v_random_suffix := pg_catalog.substr(pg_catalog.encode(extensions.gen_random_bytes(4), 'hex'), 1, 8);
        v_candidate_username := 'user_' || v_random_suffix;
    ELSE
        v_base_username := pg_catalog.regexp_replace(
            pg_catalog.lower(COALESCE(v_raw_username, '')),
            '[^a-z0-9_]', '', 'g'
        );
        IF v_base_username = '' THEN
            v_base_username := 'user';
        END IF;

        v_candidate_username := v_base_username;
        WHILE EXISTS (
            SELECT 1 FROM public.profiles
            WHERE pg_catalog.lower(username) = v_candidate_username
        ) LOOP
            v_suffix := v_suffix + 1;
            v_candidate_username := v_base_username || v_suffix::text;
        END LOOP;
    END IF;

    INSERT INTO public.profiles (
        id,
        username,
        pet_name,
        avatar_url,
        onboarding_completed
    )
    VALUES (
        NEW.id,
        v_candidate_username,
        COALESCE(
            NEW.raw_user_meta_data ->> 'full_name',
            NEW.raw_user_meta_data ->> 'name',
            v_candidate_username
        ),
        NEW.raw_user_meta_data ->> 'avatar_url',
        FALSE
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- ============================================================
-- 3. RLS & PERMISSION RESTRICTIONS (Section 3.2 & 3.3)
-- ============================================================

-- Revoke dangerous table-wide grants on gift_reservations from anon/public
REVOKE ALL ON TABLE public.gift_reservations FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.gift_reservations FROM anon, PUBLIC;

-- Authenticated users may read reservations for their own wishlist items
GRANT SELECT ON TABLE public.gift_reservations TO authenticated;

-- Tighten Wishlist Items RLS: Anonymous visitors can only select available/reserved items
DROP POLICY IF EXISTS "Wishlist items viewable by public" ON public.wishlist_items;
CREATE POLICY "Wishlist items viewable by public"
    ON public.wishlist_items FOR SELECT
    TO anon, authenticated
    USING (
        status IN ('available', 'reserved')
        OR (SELECT auth.uid()) = user_id
    );

-- Revoke EXECUTE on ALL functions from anon, then whitelist legitimate public RPCs
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.reserve_gift(UUID, BOOLEAN, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_address(UUID, TEXT) TO anon, authenticated;

-- Owner RPCs
GRANT EXECUTE ON FUNCTION public.approve_gift_disclosure(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_gift_reservation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_gift_disclosure(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_gift_reservation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_wishlist_items(UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_addresses(UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_default_address(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sweep_expired_reservations() TO authenticated;

-- Prevent future functions from being executable by anon by default
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, PUBLIC;

-- ============================================================
-- 4. HARDEN RESERVATION STATE MACHINE (Section 3.4 & 3.5)
-- ============================================================

-- Update approve_gift_disclosure: enforce AAL2 if enrolled, verify expiration
CREATE OR REPLACE FUNCTION public.approve_gift_disclosure(
    p_reservation_id UUID,
    p_address_id UUID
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
    v_address_owner UUID;
    v_user_id UUID;
BEGIN
    v_user_id := (SELECT auth.uid());
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- MFA AAL2 requirement check if owner has enrolled verified MFA factors
    IF EXISTS (
        SELECT 1 FROM auth.mfa_factors
        WHERE user_id = v_user_id
          AND status = 'verified'
    ) AND (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2' THEN
        RAISE EXCEPTION 'MFA verification required (AAL2 assurance level needed) to approve address disclosure.'
            USING ERRCODE = '42501';
    END IF;

    -- 1. Verify reservation exists and lock
    SELECT r.wishlist_item_id, r.status, r.expires_at
      INTO v_item_id, v_reservation_status, v_expires_at
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    IF v_reservation_status <> 'active' THEN
        RAISE EXCEPTION 'Cannot approve an inactive, cancelled, or completed reservation.' USING ERRCODE = '55000';
    END IF;

    -- Reject approval of expired reservations
    IF v_expires_at <= pg_catalog.now() THEN
        UPDATE public.gift_reservations
           SET status = 'expired',
               shared_address_id = NULL
         WHERE id = p_reservation_id;

        UPDATE public.wishlist_items
           SET status = 'available'
         WHERE id = v_item_id;

        RAISE EXCEPTION 'Cannot approve an expired reservation.' USING ERRCODE = '55000';
    END IF;

    -- 2. Verify wishlist item ownership
    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items wi
     WHERE wi.id = v_item_id;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can approve address disclosure.' USING ERRCODE = '42501';
    END IF;

    -- 3. Verify selected address belongs to the owner
    SELECT a.user_id
      INTO v_address_owner
      FROM public.addresses a
     WHERE a.id = p_address_id;

    IF NOT FOUND OR v_address_owner IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Selected delivery address does not exist or does not belong to you.' USING ERRCODE = '42501';
    END IF;

    -- 4. Apply atomic disclosure grant
    UPDATE public.gift_reservations
       SET shared_address_id = p_address_id,
           disclosed_at = pg_catalog.now(),
           revoked_at = NULL
     WHERE id = p_reservation_id;
END;
$$;

-- Update decline_gift_reservation: reject declining completed or expired reservations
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
    v_user_id UUID;
BEGIN
    v_user_id := (SELECT auth.uid());
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT r.wishlist_item_id, r.status
      INTO v_item_id, v_status
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    IF v_status <> 'active' THEN
        RAISE EXCEPTION 'Cannot decline a reservation that is already %.', v_status USING ERRCODE = '55000';
    END IF;

    SELECT wi.user_id
      INTO v_owner_id
      FROM public.wishlist_items wi
     WHERE wi.id = v_item_id
       FOR UPDATE;

    IF v_owner_id IS DISTINCT FROM v_user_id THEN
        RAISE EXCEPTION 'Only the wishlist owner can decline reservations.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.gift_reservations
       SET status = 'cancelled',
           cancelled_at = pg_catalog.now(),
           shared_address_id = NULL
     WHERE id = p_reservation_id;

    UPDATE public.wishlist_items
       SET status = 'available'
     WHERE id = v_item_id;
END;
$$;

-- ============================================================
-- 5. IDEMPOTENT EMAIL EVENTS TABLE (Section 4.0)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_events (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    event_type TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    recipient TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    provider_message_id TEXT,
    error_message TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    sent_at TIMESTAMPTZ,
    CONSTRAINT email_events_status_check
        CHECK (status IN ('pending', 'sent', 'failed', 'skipped'))
);

CREATE UNIQUE INDEX IF NOT EXISTS email_events_user_event_idx
    ON public.email_events (user_id, event_type);

CREATE INDEX IF NOT EXISTS email_events_recipient_idx
    ON public.email_events (recipient);

ALTER TABLE public.email_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.email_events FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.email_events TO authenticated;

DROP POLICY IF EXISTS "Users can view own email events" ON public.email_events;
CREATE POLICY "Users can view own email events"
    ON public.email_events FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- ============================================================
-- 6. AUTOMATED EXPIRY SCHEDULING (Section 3.6)
-- ============================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron'
    ) THEN
        BEGIN
            CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
            PERFORM cron.unschedule('sweep-expired-reservations');
            PERFORM cron.schedule(
                'sweep-expired-reservations',
                '*/10 * * * *',
                'SELECT public.sweep_expired_reservations();'
            );
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE 'pg_cron setup notice: %', SQLERRM;
        END;
    END IF;
END $$;
