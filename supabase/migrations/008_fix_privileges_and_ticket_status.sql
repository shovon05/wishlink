-- 008_fix_privileges_and_ticket_status.sql
-- Fixes privilege revocation gaps from 006/007, lock ordering in decline_gift_reservation,
-- least-privilege column grants on profiles, and granular reservation ticket status inspection.

-- ============================================================
-- 1. GIFT_RESERVATIONS TABLE PRIVILEGE HARDENING
-- ============================================================

-- 006 granted INSERT, UPDATE ON gift_reservations to both anon and authenticated,
-- while 007 only revoked from PUBLIC and anon. Authenticated owners could previously
-- issue direct .update({ shared_address_id }) calls and bypass AAL2 MFA & expiry checks
-- inside approve_gift_disclosure().
REVOKE INSERT, UPDATE, DELETE ON TABLE public.gift_reservations FROM authenticated, anon, PUBLIC;
DROP POLICY IF EXISTS "Owners can update shared address on active reservations" ON public.gift_reservations;
GRANT SELECT ON TABLE public.gift_reservations TO authenticated;

-- Ensure owners retain EXECUTE on cancel_gift_reservation after 007's REVOKE ALL
GRANT EXECUTE ON FUNCTION public.cancel_gift_reservation(UUID) TO authenticated;

-- ============================================================
-- 2. PROFILES COLUMN-LEVEL LEAST PRIVILEGE GRANTS
-- ============================================================

-- 006 granted broad UPDATE on profiles, and 007 added onboarding_completed & preferred_locale
-- without re-applying column-level UPDATE scoping.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO anon, authenticated;
GRANT UPDATE (
    username,
    pet_name,
    avatar_url,
    surprise_mode,
    auto_share_address,
    onboarding_completed,
    preferred_locale
) ON TABLE public.profiles TO authenticated;

-- ============================================================
-- 3. LOCK ORDER CONSISTENCY IN DECLINE_GIFT_RESERVATION
-- ============================================================

-- Match lock acquisition order of complete_gift_reservation & cancel_gift_reservation:
-- lock wishlist_items first, then gift_reservations, preventing lock-order deadlocks.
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

    -- Peek item reference before acquiring row locks
    SELECT r.wishlist_item_id
      INTO v_item_id
      FROM public.gift_reservations r
     WHERE r.id = p_reservation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found.' USING ERRCODE = 'P0002';
    END IF;

    -- 1. Lock parent wishlist item first (canonical lock order)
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

    -- 2. Lock reservation second and validate active state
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
           shared_address_id = NULL
     WHERE id = p_reservation_id;

    UPDATE public.wishlist_items
       SET status = 'available'
     WHERE id = v_item_id
       AND status = 'reserved';
END;
$$;

GRANT EXECUTE ON FUNCTION public.decline_gift_reservation(UUID) TO authenticated;

-- ============================================================
-- 4. GRANULAR RESERVATION TICKET STATUS RPC
-- ============================================================

-- Allows gifters with a matching bearer token to distinguish pending approval,
-- approved disclosure, revoked disclosure, expired, cancelled/declined, and completed states.
-- Returns 0 rows when the reservation ID + token pair does not match, preventing enumeration.
CREATE OR REPLACE FUNCTION public.get_reservation_ticket_status(
    p_reservation_id UUID,
    p_access_token TEXT
)
RETURNS TABLE (
    ticket_state TEXT,
    address_label TEXT,
    full_address TEXT,
    expires_at TIMESTAMPTZ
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
            WHEN r.status = 'expired'
              OR (r.status = 'active' AND r.expires_at <= pg_catalog.now()) THEN 'expired'
            WHEN r.status = 'active'
             AND r.shared_address_id IS NOT NULL
             AND r.revoked_at IS NULL
             AND a.id IS NOT NULL THEN 'approved'
            WHEN r.status = 'active'
             AND r.revoked_at IS NOT NULL THEN 'revoked'
            ELSE 'pending_approval'
        END::TEXT AS ticket_state,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.shared_address_id IS NOT NULL
             AND r.revoked_at IS NULL
             AND a.id IS NOT NULL THEN a.label
            ELSE NULL::TEXT
        END AS address_label,
        CASE
            WHEN r.status = 'active'
             AND r.expires_at > pg_catalog.now()
             AND r.shared_address_id IS NOT NULL
             AND r.revoked_at IS NULL
             AND a.id IS NOT NULL THEN a.full_address
            ELSE NULL::TEXT
        END AS full_address,
        r.expires_at
    FROM public.gift_reservations AS r
    JOIN private.gift_reservation_secrets AS s
      ON s.reservation_id = r.id
    JOIN public.wishlist_items AS wi
      ON wi.id = r.wishlist_item_id
    LEFT JOIN public.addresses AS a
      ON a.id = r.shared_address_id
     AND a.user_id = wi.user_id
    WHERE r.id = p_reservation_id
      AND (
          s.token_hash = encode(extensions.digest(p_access_token, 'sha256'), 'hex')
          OR s.access_token::text = p_access_token
      );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_reservation_ticket_status(UUID, TEXT) TO anon, authenticated;
