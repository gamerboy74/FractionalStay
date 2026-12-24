-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Security, RLS Hardening & Persistent Stores (008)
-- Run in: Supabase Dashboard → SQL Editor → New Query
--
-- What this migration does:
--   1. Drops unsafe public-read RLS policies on organizations & profiles
--      (prevents anon exposure of partner bank accounts, GSTIN, and user PII)
--   2. Adds hotel_staff membership table for real multi-user HOTEL_STAFF RBAC
--   3. Enables RLS on pricing_rules and booking_addons
--   4. Hardens bookings, rooms, hotels, reviews, and profiles RLS + triggers
--   5. Hardens SECURITY DEFINER functions (search_path, grants, 30-min UV buffer)
--   6. Adds persistent tables for platform_settings, hotel_ranking_configs,
--      concierge_threads, concierge_messages, and payout_requests
--   7. Adds missing traveler profile columns (city, upi_id, emergency_phone)
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- 1. Drop overly permissive public read policies from migration 004
DROP POLICY IF EXISTS "orgs_public_read" ON public.organizations;
DROP POLICY IF EXISTS "profiles_public_read" ON public.profiles;

-- 2. Add traveler profile columns expected by /account/profile
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS city            TEXT,
  ADD COLUMN IF NOT EXISTS upi_id          TEXT,
  ADD COLUMN IF NOT EXISTS emergency_phone TEXT;

-- Prevent non-admin/non-service callers from escalating role or id_verified via profile UPDATE
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.fs_is_admin() THEN
    NEW.role := OLD.role;
    NEW.id_verified := OLD.id_verified;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 3. Real hotel_staff membership table (replaces volatile in-memory roster)
CREATE TABLE IF NOT EXISTS public.hotel_staff (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id          UUID        NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  user_id           UUID        REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_role        TEXT        NOT NULL DEFAULT 'FRONT_DESK'
                    CHECK (staff_role IN ('FRONT_DESK', 'HOUSEKEEPING_LEAD', 'PROPERTY_MANAGER', 'SECURITY')),
  full_name         TEXT,
  email             TEXT,
  phone             TEXT,
  status            TEXT        NOT NULL DEFAULT 'ON_DUTY'
                    CHECK (status IN ('ON_DUTY', 'OFF_DUTY')),
  shift_timing      TEXT        DEFAULT '08:00 AM – 04:00 PM (Morning)',
  qr_access_granted BOOLEAN     NOT NULL DEFAULT TRUE,
  assigned_floors   TEXT        DEFAULT 'Main Reception',
  is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hotel_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_hotel_staff_user ON public.hotel_staff (user_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_hotel_staff_hotel ON public.hotel_staff (hotel_id);

ALTER TABLE public.hotel_staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hotel_staff_owner_all" ON public.hotel_staff
  FOR ALL USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

CREATE POLICY "hotel_staff_self_read" ON public.hotel_staff
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "hotel_staff_admin_all" ON public.hotel_staff
  FOR ALL USING (public.fs_is_admin())
  WITH CHECK (public.fs_is_admin());

-- Helper to check whether auth.uid() owns or staffs a hotel
CREATE OR REPLACE FUNCTION public.fs_user_has_hotel_access(p_hotel_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.fs_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE h.id = p_hotel_id AND o.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.hotel_staff hs
      WHERE hs.hotel_id = p_hotel_id
        AND hs.user_id = auth.uid()
        AND hs.is_active = TRUE
    );
$$;

-- 4. Enable RLS on pricing_rules and booking_addons (omitted in 001)
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_addons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pricing_rules_public_read" ON public.pricing_rules;
CREATE POLICY "pricing_rules_public_read" ON public.pricing_rules
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "pricing_rules_owner_all" ON public.pricing_rules;
CREATE POLICY "pricing_rules_owner_all" ON public.pricing_rules
  FOR ALL USING (
    room_type_id IN (
      SELECT rt.id FROM public.room_types rt
      JOIN public.hotels h ON rt.hotel_id = h.id
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    room_type_id IN (
      SELECT rt.id FROM public.room_types rt
      JOIN public.hotels h ON rt.hotel_id = h.id
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "booking_addons_read_own" ON public.booking_addons;
CREATE POLICY "booking_addons_read_own" ON public.booking_addons
  FOR SELECT USING (
    booking_id IN (
      SELECT b.id FROM public.bookings b
      WHERE b.customer_id = auth.uid() OR public.fs_user_has_hotel_access(b.hotel_id)
    )
  );

-- 5. Harden bookings, rooms, hotels, and reviews RLS
DROP POLICY IF EXISTS "bookings_customer_own" ON public.bookings;
DROP POLICY IF EXISTS "bookings_customer_select" ON public.bookings;
CREATE POLICY "bookings_customer_select" ON public.bookings
  FOR SELECT USING (customer_id = auth.uid());

DROP POLICY IF EXISTS "bookings_hotel_staff_select" ON public.bookings;
CREATE POLICY "bookings_hotel_staff_select" ON public.bookings
  FOR SELECT USING (public.fs_user_has_hotel_access(hotel_id));

DROP POLICY IF EXISTS "rooms_owner_update" ON public.rooms;
CREATE POLICY "rooms_owner_update" ON public.rooms
  FOR UPDATE USING (public.fs_user_has_hotel_access(hotel_id))
  WITH CHECK (public.fs_user_has_hotel_access(hotel_id));

DROP POLICY IF EXISTS "hotels_public_read" ON public.hotels;
CREATE POLICY "hotels_public_read" ON public.hotels
  FOR SELECT USING (
    is_active = TRUE
    AND approved_at IS NOT NULL
    AND verification_status = 'APPROVED'
  );

DROP POLICY IF EXISTS "super_admin_manage_hotels" ON public.hotels;
CREATE POLICY "super_admin_manage_hotels" ON public.hotels
  FOR ALL USING (public.fs_is_admin())
  WITH CHECK (public.fs_is_admin());

-- Prevent hotel owners/staff from modifying rating/comment/customer on reviews (only reply/reply_at allowed)
CREATE OR REPLACE FUNCTION public.restrict_review_host_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.fs_is_admin() THEN
    NEW.booking_id   := OLD.booking_id;
    NEW.customer_id  := OLD.customer_id;
    NEW.hotel_id     := OLD.hotel_id;
    NEW.rating       := OLD.rating;
    NEW.comment      := OLD.comment;
    NEW.is_published := OLD.is_published;
    NEW.created_at   := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reviews_restrict_host_update ON public.reviews;
CREATE TRIGGER trg_reviews_restrict_host_update
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.restrict_review_host_update();

-- 6. Harden SECURITY DEFINER functions (search_path + 30-min UV buffer + grants)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.acquire_available_room(UUID, TIMESTAMPTZ, TIMESTAMPTZ);
CREATE OR REPLACE FUNCTION public.acquire_available_room(
  p_room_type_id   UUID,
  p_check_in_at    TIMESTAMPTZ,
  p_check_out_at   TIMESTAMPTZ,
  p_buffer_minutes INT DEFAULT 30
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room_id UUID;
  v_buf     INTERVAL := make_interval(mins => GREATEST(0, COALESCE(p_buffer_minutes, 30)));
BEGIN
  SELECT r.id INTO v_room_id
  FROM public.rooms r
  WHERE r.room_type_id = p_room_type_id
    AND r.status = 'available'
    AND NOT EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.room_id = r.id
        AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW')
        AND b.check_in_at < (p_check_out_at + v_buf)
        AND (b.check_out_at + v_buf) > p_check_in_at
    )
  ORDER BY r.floor ASC NULLS LAST, r.room_number ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  RETURN v_room_id;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_available_room(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_available_room(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INT) TO service_role;

-- 7. Persistent tables for previously in-memory stores
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id                     TEXT        PRIMARY KEY DEFAULT 'default',
  commission             NUMERIC(5,2) NOT NULL DEFAULT 10,
  min_hours              INT         NOT NULL DEFAULT 1,
  max_hours              INT         NOT NULL DEFAULT 12,
  cleaning_buffer        INT         NOT NULL DEFAULT 30,
  payout_schedule        TEXT        NOT NULL DEFAULT 'biweekly',
  enable_sms             BOOLEAN     NOT NULL DEFAULT TRUE,
  enable_dynamic_pricing BOOLEAN     NOT NULL DEFAULT TRUE,
  maintenance_mode       BOOLEAN     NOT NULL DEFAULT FALSE,
  announcement           JSONB       NOT NULL DEFAULT '{"enabled":true,"text":"Instant Turnstile Access: Reserve 3+ hours and enjoy complimentary lounge access & priority UV sanitization buffer.","linkText":"Explore Stays","linkUrl":"/search"}'::jsonb,
  support                JSONB       NOT NULL DEFAULT '{"phone":"+91 98200 12345","whatsapp":"+91 98200 12345","email":"concierge@fractionalstay.com","turnstileHotline":"1800-419-STAY"}'::jsonb,
  footer                 JSONB       NOT NULL DEFAULT '{"tagline":"India''s premier hourly micro-stay platform. Reserve verified hotel suites, quiet work pods, and airport transit rooms for 1 to 12 hours. Pay strictly for your stay duration.","featuredHubs":["Mumbai BKC Hub","Delhi Aerocity T3","Bengaluru Indiranagar","Hyderabad HITEC City"]}'::jsonb,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "platform_settings_admin_all" ON public.platform_settings
  FOR ALL USING (public.fs_is_admin())
  WITH CHECK (public.fs_is_admin());

CREATE TABLE IF NOT EXISTS public.hotel_ranking_configs (
  hotel_id         UUID         PRIMARY KEY REFERENCES public.hotels(id) ON DELETE CASCADE,
  visibility_tier  TEXT         NOT NULL DEFAULT 'STANDARD' CHECK (visibility_tier IN ('STANDARD', 'FEATURED', 'FLAGSHIP')),
  boost_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.0,
  is_pinned        BOOLEAN      NOT NULL DEFAULT FALSE,
  pin_label        TEXT,
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

ALTER TABLE public.hotel_ranking_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hotel_ranking_admin_all" ON public.hotel_ranking_configs
  FOR ALL USING (public.fs_is_admin())
  WITH CHECK (public.fs_is_admin());

CREATE POLICY "hotel_ranking_partner_read" ON public.hotel_ranking_configs
  FOR SELECT USING (public.fs_user_has_hotel_access(hotel_id));

CREATE TABLE IF NOT EXISTS public.concierge_threads (
  id              TEXT        PRIMARY KEY,
  hotel_id        UUID        REFERENCES public.hotels(id) ON DELETE CASCADE,
  customer_id     UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_name      TEXT        NOT NULL DEFAULT 'Guest',
  room_name       TEXT        NOT NULL DEFAULT 'Hourly Suite',
  unread_count    INT         NOT NULL DEFAULT 0,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.concierge_messages (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id            TEXT        NOT NULL REFERENCES public.concierge_threads(id) ON DELETE CASCADE,
  sender               TEXT        NOT NULL CHECK (sender IN ('guest', 'host', 'system')),
  text                 TEXT        NOT NULL,
  is_guardrail_warning BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_concierge_threads_hotel ON public.concierge_threads (hotel_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_concierge_messages_thread ON public.concierge_messages (thread_id, created_at ASC);

ALTER TABLE public.concierge_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concierge_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "concierge_threads_access" ON public.concierge_threads
  FOR ALL USING (
    customer_id = auth.uid()
    OR (hotel_id IS NOT NULL AND public.fs_user_has_hotel_access(hotel_id))
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR (hotel_id IS NOT NULL AND public.fs_user_has_hotel_access(hotel_id))
  );

CREATE POLICY "concierge_messages_access" ON public.concierge_messages
  FOR ALL USING (
    thread_id IN (
      SELECT id FROM public.concierge_threads
      WHERE customer_id = auth.uid()
        OR (hotel_id IS NOT NULL AND public.fs_user_has_hotel_access(hotel_id))
    )
  )
  WITH CHECK (
    thread_id IN (
      SELECT id FROM public.concierge_threads
      WHERE customer_id = auth.uid()
        OR (hotel_id IS NOT NULL AND public.fs_user_has_hotel_access(hotel_id))
    )
  );

CREATE TABLE IF NOT EXISTS public.payout_requests (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id     UUID          NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  org_id       UUID          NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  amount       NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  status       TEXT          NOT NULL DEFAULT 'INITIATED'
               CHECK (status IN ('PENDING', 'INITIATED', 'PROCESSING', 'PAID', 'FAILED')),
  reference_id TEXT          NOT NULL UNIQUE,
  notes        TEXT,
  requested_by UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  processed_by UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payout_requests_hotel ON public.payout_requests (hotel_id, created_at DESC);

ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payout_requests_owner_read" ON public.payout_requests
  FOR SELECT USING (
    org_id IN (SELECT id FROM public.organizations WHERE owner_id = auth.uid())
    OR public.fs_is_admin()
  );

CREATE POLICY "payout_requests_admin_all" ON public.payout_requests
  FOR ALL USING (public.fs_is_admin())
  WITH CHECK (public.fs_is_admin());
