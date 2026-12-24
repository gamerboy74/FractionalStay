-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Full Database Schema
-- Run in Supabase SQL Editor: Dashboard → SQL Editor → New Query
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ENUM types
CREATE TYPE user_role            AS ENUM ('SUPER_ADMIN', 'HOTEL_OWNER', 'HOTEL_STAFF', 'CUSTOMER');
CREATE TYPE booking_status       AS ENUM ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW');
CREATE TYPE room_status          AS ENUM ('available', 'occupied', 'cleaning', 'maintenance', 'blocked');
CREATE TYPE hotel_category       AS ENUM ('hotel', 'guest_house', 'boutique', 'serviced_apartment', 'dormitory');
CREATE TYPE cancellation_policy  AS ENUM ('1_hour', '2_hours', 'no_refund');

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 3. Core tables
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CREATE TABLE public.profiles (
  id           UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role         user_role   NOT NULL DEFAULT 'CUSTOMER',
  full_name    TEXT,
  phone        TEXT,
  avatar_url   TEXT,
  id_verified  BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE public.organizations (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name                TEXT        NOT NULL,
  logo_url            TEXT,
  business_reg_number TEXT,
  gstin               TEXT,
  stripe_connect_id   TEXT,
  commission_rate     NUMERIC(5,4) NOT NULL DEFAULT 0.1000,
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.hotels (
  id                   UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               UUID              NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name                 TEXT              NOT NULL,
  description          TEXT,
  address              TEXT              NOT NULL,
  city                 TEXT              NOT NULL,
  state                TEXT              NOT NULL,
  country              TEXT              NOT NULL DEFAULT 'India',
  pincode              TEXT,
  lat                  DOUBLE PRECISION  NOT NULL,
  lng                  DOUBLE PRECISION  NOT NULL,
  star_rating          SMALLINT          CHECK (star_rating BETWEEN 1 AND 5),
  category             hotel_category    NOT NULL DEFAULT 'hotel',
  amenities            TEXT[]            NOT NULL DEFAULT '{}',
  images               TEXT[]            NOT NULL DEFAULT '{}',
  check_in_policy      TEXT,
  house_rules          TEXT,
  cancellation_policy  cancellation_policy NOT NULL DEFAULT '1_hour',
  is_active            BOOLEAN           NOT NULL DEFAULT FALSE,
  approved_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ       NOT NULL DEFAULT NOW()
);

CREATE TABLE public.room_types (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id         UUID        NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name             TEXT        NOT NULL,
  description      TEXT,
  capacity         SMALLINT    NOT NULL DEFAULT 2,
  amenities        TEXT[]      NOT NULL DEFAULT '{}',
  images           TEXT[]      NOT NULL DEFAULT '{}',
  base_hourly_rate NUMERIC(10,2) NOT NULL,
  min_hours        SMALLINT    NOT NULL DEFAULT 1,
  max_hours        SMALLINT    NOT NULL DEFAULT 12,
  is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.rooms (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  room_type_id  UUID        NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
  hotel_id      UUID        NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_number   TEXT        NOT NULL,
  floor         SMALLINT,
  status        room_status NOT NULL DEFAULT 'available',
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hotel_id, room_number)
);

CREATE TABLE public.pricing_rules (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  room_type_id      UUID        NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
  name              TEXT,
  day_of_week       SMALLINT[],
  hour_start        SMALLINT    NOT NULL CHECK (hour_start BETWEEN 0 AND 23),
  hour_end          SMALLINT    NOT NULL CHECK (hour_end   BETWEEN 1 AND 24),
  multiplier        NUMERIC(5,4),
  flat_rate_override NUMERIC(10,2),
  valid_from        DATE,
  valid_to          DATE,
  CHECK (multiplier IS NOT NULL OR flat_rate_override IS NOT NULL),
  CHECK (hour_start < hour_end)
);

CREATE TABLE public.addons (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id    UUID        NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL,
  description TEXT,
  price       NUMERIC(10,2) NOT NULL,
  is_active   BOOLEAN     NOT NULL DEFAULT TRUE
);

CREATE TABLE public.bookings (
  id                  UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref         TEXT           NOT NULL UNIQUE,
  room_id             UUID           NOT NULL REFERENCES public.rooms(id),
  room_type_id        UUID           NOT NULL REFERENCES public.room_types(id),
  hotel_id            UUID           NOT NULL REFERENCES public.hotels(id),
  customer_id         UUID           NOT NULL REFERENCES public.profiles(id),
  check_in_at         TIMESTAMPTZ    NOT NULL,
  check_out_at        TIMESTAMPTZ    NOT NULL,
  duration_hours      NUMERIC(4,2)   NOT NULL,
  guests_count        SMALLINT       NOT NULL DEFAULT 1,
  status              booking_status NOT NULL DEFAULT 'PENDING',
  base_hourly_rate    NUMERIC(10,2)  NOT NULL,
  room_subtotal       NUMERIC(10,2)  NOT NULL,
  addon_total         NUMERIC(10,2)  NOT NULL DEFAULT 0,
  discount_amount     NUMERIC(10,2)  NOT NULL DEFAULT 0,
  platform_fee        NUMERIC(10,2)  NOT NULL DEFAULT 0,
  hotel_payout        NUMERIC(10,2)  NOT NULL,
  total_amount        NUMERIC(10,2)  NOT NULL,
  currency            CHAR(3)        NOT NULL DEFAULT 'INR',
  payment_intent_id   TEXT,
  payment_method      TEXT,
  paid_at             TIMESTAMPTZ,
  cancelled_at        TIMESTAMPTZ,
  cancellation_reason TEXT,
  refund_amount       NUMERIC(10,2),
  refund_id           TEXT,
  checked_in_at       TIMESTAMPTZ,
  checked_out_at      TIMESTAMPTZ,
  notes               TEXT,
  created_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  CHECK (check_out_at > check_in_at),
  -- PREVENT DOUBLE BOOKINGS at DB level
  EXCLUDE USING gist (room_id WITH =, tstzrange(check_in_at, check_out_at) WITH &&)
    WHERE (status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW'))
);

CREATE TABLE public.booking_addons (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  addon_id    UUID        NOT NULL REFERENCES public.addons(id),
  quantity    SMALLINT    NOT NULL DEFAULT 1,
  unit_price  NUMERIC(10,2) NOT NULL
);

CREATE TABLE public.reviews (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   UUID        NOT NULL UNIQUE REFERENCES public.bookings(id),
  customer_id  UUID        NOT NULL REFERENCES public.profiles(id),
  hotel_id     UUID        NOT NULL REFERENCES public.hotels(id),
  rating       SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  reply        TEXT,
  reply_at     TIMESTAMPTZ,
  is_published BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.notifications (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       TEXT        NOT NULL,
  title      TEXT        NOT NULL,
  body       TEXT        NOT NULL,
  link       TEXT,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 4. Indexes
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CREATE INDEX idx_hotels_city         ON public.hotels (city) WHERE is_active = TRUE;
CREATE INDEX idx_hotels_approved     ON public.hotels (approved_at) WHERE approved_at IS NOT NULL;
CREATE INDEX idx_room_types_hotel    ON public.room_types (hotel_id) WHERE is_active = TRUE;
CREATE INDEX idx_rooms_type          ON public.rooms (room_type_id);
CREATE INDEX idx_rooms_hotel         ON public.rooms (hotel_id);
CREATE INDEX idx_bookings_customer   ON public.bookings (customer_id);
CREATE INDEX idx_bookings_hotel      ON public.bookings (hotel_id);
CREATE INDEX idx_bookings_room_time  ON public.bookings USING gist (room_id, tstzrange(check_in_at, check_out_at));
CREATE INDEX idx_bookings_status     ON public.bookings (status);
CREATE INDEX idx_reviews_hotel       ON public.reviews (hotel_id) WHERE is_published = TRUE;
CREATE INDEX idx_notifications_user  ON public.notifications (user_id, read_at);

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 5. Auto-update updated_at
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER trg_hotels_updated_at   BEFORE UPDATE ON public.hotels   FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.bookings  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 6. Auto-create profile on signup
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role  user_role := 'CUSTOMER';
  v_intent TEXT := NEW.raw_user_meta_data->>'intent';
BEGIN
  IF v_intent = 'hotel_owner' THEN v_role := 'HOTEL_OWNER'; END IF;

  INSERT INTO public.profiles (id, role, full_name, phone)
  VALUES (
    NEW.id,
    v_role,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'phone'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Write role to app_metadata so middleware can read it from JWT
  UPDATE auth.users
  SET raw_app_meta_data = raw_app_meta_data || jsonb_build_object('fs_role', v_role::text)
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 7. Atomic room acquisition RPC (prevents race conditions)
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CREATE OR REPLACE FUNCTION public.acquire_available_room(
  p_room_type_id  UUID,
  p_check_in_at   TIMESTAMPTZ,
  p_check_out_at  TIMESTAMPTZ
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_room_id UUID;
BEGIN
  -- Lock a room that is available and not already booked in window
  SELECT r.id INTO v_room_id
  FROM public.rooms r
  WHERE r.room_type_id = p_room_type_id
    AND r.status = 'available'
    AND NOT EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.room_id = r.id
        AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW')
        AND b.check_in_at < p_check_out_at
        AND b.check_out_at > p_check_in_at
    )
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  RETURN v_room_id; -- NULL if none available
END;
$$;

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- 8. Row Level Security (RLS) Policies
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ALTER TABLE public.profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotels        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_types    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: users manage own profile; admin reads all
CREATE POLICY "profiles_own" ON public.profiles
  FOR ALL USING (auth.uid() = id);

CREATE POLICY "profiles_admin_read" ON public.profiles
  FOR SELECT USING ((auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN');

-- Hotels: public can read active approved hotels
CREATE POLICY "hotels_public_read" ON public.hotels
  FOR SELECT USING (is_active = TRUE AND approved_at IS NOT NULL);

-- Hotels: owner can manage own hotels
CREATE POLICY "hotels_owner_all" ON public.hotels
  FOR ALL USING (
    org_id IN (
      SELECT id FROM public.organizations WHERE owner_id = auth.uid()
    )
  );

-- Hotels: admin can do everything
CREATE POLICY "hotels_admin_all" ON public.hotels
  FOR ALL USING ((auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN');

-- Room types: public read
CREATE POLICY "room_types_public_read" ON public.room_types
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "room_types_owner_all" ON public.room_types
  FOR ALL USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

-- Rooms: owner manage
CREATE POLICY "rooms_owner_all" ON public.rooms
  FOR ALL USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

CREATE POLICY "rooms_public_read" ON public.rooms
  FOR SELECT USING (status = 'available');

-- Bookings: customers see own bookings
CREATE POLICY "bookings_customer_own" ON public.bookings
  FOR ALL USING (customer_id = auth.uid());

-- Bookings: hotel owner sees their hotel bookings
CREATE POLICY "bookings_hotel_owner" ON public.bookings
  FOR SELECT USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

-- Bookings: admin sees all
CREATE POLICY "bookings_admin" ON public.bookings
  FOR ALL USING ((auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN');

-- Reviews: public read published; customer manage own
CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (is_published = TRUE);

CREATE POLICY "reviews_customer_own" ON public.reviews
  FOR INSERT WITH CHECK (customer_id = auth.uid());

-- Addons: public read active
CREATE POLICY "addons_public_read" ON public.addons
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "addons_owner_all" ON public.addons
  FOR ALL USING (
    hotel_id IN (
      SELECT h.id FROM public.hotels h
      JOIN public.organizations o ON h.org_id = o.id
      WHERE o.owner_id = auth.uid()
    )
  );

-- Notifications: own only
CREATE POLICY "notifications_own" ON public.notifications
  FOR ALL USING (user_id = auth.uid());

-- Organizations: owner manages own
CREATE POLICY "orgs_owner_all" ON public.organizations
  FOR ALL USING (owner_id = auth.uid());

CREATE POLICY "orgs_admin_all" ON public.organizations
  FOR ALL USING ((auth.jwt()->'app_metadata'->>'fs_role') = 'SUPER_ADMIN');
