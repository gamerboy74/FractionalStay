# DATABASE_SCHEMA.md — FractionalStay PostgreSQL Schema

> Last updated: 2026-10-04 | Version: 1.0.0
> All timestamps stored as TIMESTAMPTZ (UTC). Client converts to local.

---

## Extensions Required

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";     -- UUID generation
CREATE EXTENSION IF NOT EXISTS "btree_gist";    -- Exclusion constraint for overlap
CREATE EXTENSION IF NOT EXISTS "pg_trgm";       -- Full-text search on names
CREATE EXTENSION IF NOT EXISTS "earthdistance"; -- Geospatial distance
CREATE EXTENSION IF NOT EXISTS "cube";          -- Required by earthdistance
```

---

## Tables

### 1. profiles
Extends Supabase `auth.users`. Created automatically on user signup via trigger.

```sql
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL DEFAULT 'CUSTOMER'
                  CHECK (role IN ('SUPER_ADMIN', 'HOTEL_OWNER', 'HOTEL_STAFF', 'CUSTOMER')),
  full_name     TEXT,
  phone         TEXT UNIQUE,
  avatar_url    TEXT,
  id_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  id_doc_url    TEXT,        -- encrypted reference in private storage bucket
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger: auto-create profile on auth.users INSERT
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

---

### 2. organizations
Hotel chain or individual owner entity.

```sql
CREATE TABLE organizations (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id             UUID NOT NULL REFERENCES profiles(id),
  name                 TEXT NOT NULL,
  logo_url             TEXT,
  business_reg_number  TEXT,
  gstin                TEXT,
  id_doc_url           TEXT,        -- owner KYC document
  bank_account_name    TEXT,
  stripe_connect_id    TEXT UNIQUE, -- Stripe Connect account ID
  commission_rate      NUMERIC(5,4) NOT NULL DEFAULT 0.10, -- 10%
  verified_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 3. hotels
Individual property.

```sql
CREATE TABLE hotels (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id         UUID NOT NULL REFERENCES organizations(id),
  name           TEXT NOT NULL,
  description    TEXT,
  address        TEXT NOT NULL,
  city           TEXT NOT NULL,
  state          TEXT NOT NULL,
  country        TEXT NOT NULL DEFAULT 'IN',
  pincode        TEXT,
  lat            NUMERIC(10, 7) NOT NULL,
  lng            NUMERIC(10, 7) NOT NULL,
  star_rating    SMALLINT CHECK (star_rating BETWEEN 1 AND 5),
  category       TEXT NOT NULL DEFAULT 'hotel'
                   CHECK (category IN ('hotel','guest_house','boutique','serviced_apartment','dormitory')),
  amenities      TEXT[] DEFAULT '{}',       -- ['wifi','ac','parking','gym',...]
  images         TEXT[] DEFAULT '{}',       -- Supabase Storage public URLs
  check_in_policy TEXT,                     -- What ID guests must show
  house_rules    TEXT,
  cancellation_policy TEXT NOT NULL DEFAULT '1_hour',
                   -- '1_hour' | '2_hours' | 'no_refund'
  is_active      BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at    TIMESTAMPTZ,               -- NULL = pending approval
  approved_by    UUID REFERENCES profiles(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hotels_city_active   ON hotels (city, is_active, approved_at);
CREATE INDEX idx_hotels_location      ON hotels USING GIST (ll_to_earth(lat, lng));
CREATE INDEX idx_hotels_org           ON hotels (org_id);
```

---

### 4. room_types
A category of rooms within a hotel (e.g., "Deluxe AC", "Standard").

```sql
CREATE TABLE room_types (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id         UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  description      TEXT,
  capacity         SMALLINT NOT NULL DEFAULT 1,
  amenities        TEXT[] DEFAULT '{}',
  images           TEXT[] DEFAULT '{}',
  base_hourly_rate NUMERIC(10,2) NOT NULL,
  min_hours        SMALLINT NOT NULL DEFAULT 1,
  max_hours        SMALLINT NOT NULL DEFAULT 12,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT min_lte_max CHECK (min_hours <= max_hours)
);

CREATE INDEX idx_room_types_hotel ON room_types (hotel_id, is_active);
```

---

### 5. rooms
Physical room instances.

```sql
CREATE TYPE room_status AS ENUM ('available', 'occupied', 'cleaning', 'maintenance', 'blocked');

CREATE TABLE rooms (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_type_id UUID NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
  hotel_id     UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  room_number  TEXT NOT NULL,
  floor        SMALLINT,
  status       room_status NOT NULL DEFAULT 'available',
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (hotel_id, room_number)
);

CREATE INDEX idx_rooms_hotel_status ON rooms (hotel_id, status);
CREATE INDEX idx_rooms_type         ON rooms (room_type_id);
```

---

### 6. pricing_rules
Time-based pricing overrides per room type.

```sql
CREATE TABLE pricing_rules (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_type_id      UUID NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
  name              TEXT,                    -- e.g. "Morning Peak"
  day_of_week       SMALLINT[],             -- NULL = all days; 0=Sun, 6=Sat
  hour_start        SMALLINT NOT NULL CHECK (hour_start BETWEEN 0 AND 23),
  hour_end          SMALLINT NOT NULL CHECK (hour_end BETWEEN 1 AND 24),
  multiplier        NUMERIC(4,2),           -- e.g. 1.30 = +30%
  flat_rate_override NUMERIC(10,2),         -- override base rate entirely
  valid_from        DATE,
  valid_to          DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT one_of_rule CHECK (
    (multiplier IS NOT NULL AND flat_rate_override IS NULL) OR
    (multiplier IS NULL AND flat_rate_override IS NOT NULL)
  ),
  CONSTRAINT hour_order CHECK (hour_start < hour_end)
);
```

---

### 7. bookings
The central fact table.

```sql
CREATE TYPE booking_status AS ENUM (
  'PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED',
  'CANCELLED', 'EXPIRED', 'NO_SHOW'
);

CREATE TABLE bookings (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_ref         TEXT UNIQUE NOT NULL,   -- e.g. "FS-2610-ABCD"
  room_id             UUID NOT NULL REFERENCES rooms(id),
  room_type_id        UUID NOT NULL REFERENCES room_types(id),
  hotel_id            UUID NOT NULL REFERENCES hotels(id),
  customer_id         UUID NOT NULL REFERENCES profiles(id),

  check_in_at         TIMESTAMPTZ NOT NULL,
  check_out_at        TIMESTAMPTZ NOT NULL,
  duration_hours      NUMERIC(4,2) NOT NULL,

  guests_count        SMALLINT NOT NULL DEFAULT 1,
  status              booking_status NOT NULL DEFAULT 'PENDING',

  -- Pricing snapshot (frozen at booking time, not live)
  base_hourly_rate    NUMERIC(10,2) NOT NULL,
  room_subtotal       NUMERIC(10,2) NOT NULL,
  addon_total         NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_amount     NUMERIC(10,2) NOT NULL DEFAULT 0,
  platform_fee        NUMERIC(10,2) NOT NULL,
  hotel_payout        NUMERIC(10,2) NOT NULL,
  total_amount        NUMERIC(10,2) NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'INR',

  -- Payment
  payment_intent_id   TEXT UNIQUE,            -- Stripe PaymentIntent ID
  payment_method      TEXT,                   -- 'card' | 'upi' | 'wallet'
  paid_at             TIMESTAMPTZ,

  -- Cancellation
  cancelled_at        TIMESTAMPTZ,
  cancelled_by        UUID REFERENCES profiles(id),
  cancellation_reason TEXT,
  refund_amount       NUMERIC(10,2),
  refund_id           TEXT,                   -- Stripe Refund ID

  -- Check-in
  checked_in_at       TIMESTAMPTZ,
  checked_in_by       UUID REFERENCES profiles(id),

  -- Check-out
  checked_out_at      TIMESTAMPTZ,

  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT checkout_after_checkin CHECK (check_out_at > check_in_at),
  CONSTRAINT duration_positive CHECK (duration_hours > 0)
);

-- Prevent double bookings at DB level
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_double_booking
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(check_in_at, check_out_at, '[)') WITH &&
  )
  WHERE (status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW'));

-- Performance indexes
CREATE INDEX idx_bookings_room_time ON bookings
  (room_id, check_in_at, check_out_at)
  WHERE status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW');

CREATE INDEX idx_bookings_hotel_date  ON bookings (hotel_id, check_in_at);
CREATE INDEX idx_bookings_customer    ON bookings (customer_id, created_at DESC);
CREATE INDEX idx_bookings_status      ON bookings (status, created_at);
CREATE INDEX idx_bookings_payment     ON bookings (payment_intent_id);
```

---

### 8. booking_addons

```sql
CREATE TABLE addons (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id    UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,    -- 'Breakfast', 'Workspace Kit', 'Late Checkout'
  description TEXT,
  price       NUMERIC(10,2) NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE booking_addons (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id  UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  addon_id    UUID NOT NULL REFERENCES addons(id),
  quantity    SMALLINT NOT NULL DEFAULT 1,
  price       NUMERIC(10,2) NOT NULL,   -- snapshot at booking time
  UNIQUE (booking_id, addon_id)
);
```

---

### 9. reviews

```sql
CREATE TABLE reviews (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id    UUID NOT NULL UNIQUE REFERENCES bookings(id),
  customer_id   UUID NOT NULL REFERENCES profiles(id),
  hotel_id      UUID NOT NULL REFERENCES hotels(id),
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  reply         TEXT,           -- hotel's reply
  reply_at      TIMESTAMPTZ,
  is_published  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_hotel ON reviews (hotel_id, is_published, created_at DESC);
```

---

### 10. hotel_staff

```sql
CREATE TABLE hotel_staff (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id    UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  profile_id  UUID REFERENCES profiles(id),   -- NULL until invite accepted
  email       TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'receptionist'
                CHECK (role IN ('manager', 'receptionist')),
  invite_token TEXT UNIQUE,
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  joined_at   TIMESTAMPTZ,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (hotel_id, email)
);
```

---

### 11. discount_codes

```sql
CREATE TABLE discount_codes (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id         UUID REFERENCES hotels(id),   -- NULL = platform-wide
  code             TEXT NOT NULL UNIQUE,
  description      TEXT,
  discount_type    TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value   NUMERIC(10,2) NOT NULL,
  max_uses         INTEGER,
  uses_count       INTEGER NOT NULL DEFAULT 0,
  min_booking_amt  NUMERIC(10,2),
  valid_from       TIMESTAMPTZ,
  valid_to         TIMESTAMPTZ,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 12. payouts

```sql
CREATE TABLE payouts (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id              UUID NOT NULL REFERENCES organizations(id),
  period_start        DATE NOT NULL,
  period_end          DATE NOT NULL,
  bookings_count      INTEGER NOT NULL DEFAULT 0,
  gross_amount        NUMERIC(12,2) NOT NULL,
  commission          NUMERIC(12,2) NOT NULL,
  net_amount          NUMERIC(12,2) NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'processing', 'paid', 'failed')),
  stripe_transfer_id  TEXT UNIQUE,
  initiated_at        TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 13. notifications

```sql
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,   -- 'BOOKING_CONFIRMED' | 'CHECKIN_REMINDER' | ...
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  link        TEXT,            -- deep link path
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications (user_id, read_at, created_at DESC);
```

---

## Row-Level Security (RLS) Policies

```sql
-- Enable RLS on all tables
ALTER TABLE profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotels          ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_types      ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms           ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings        ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews         ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications   ENABLE ROW LEVEL SECURITY;

-- profiles: users see only their own profile
CREATE POLICY "profiles: self access"
  ON profiles FOR ALL
  USING (id = auth.uid());

-- hotels: public can read approved active hotels
CREATE POLICY "hotels: public read"
  ON hotels FOR SELECT
  USING (is_active = true AND approved_at IS NOT NULL);

-- hotels: owners can manage their own
CREATE POLICY "hotels: owner manage"
  ON hotels FOR ALL
  USING (
    org_id IN (
      SELECT id FROM organizations WHERE owner_id = auth.uid()
    )
  );

-- bookings: customers see their own
CREATE POLICY "bookings: customer self"
  ON bookings FOR SELECT
  USING (customer_id = auth.uid());

-- bookings: hotel owners see their hotel bookings
CREATE POLICY "bookings: hotel owner read"
  ON bookings FOR SELECT
  USING (
    hotel_id IN (
      SELECT h.id FROM hotels h
      JOIN organizations o ON o.id = h.org_id
      WHERE o.owner_id = auth.uid()
    )
  );

-- notifications: each user sees only their own
CREATE POLICY "notifications: self"
  ON notifications FOR ALL
  USING (user_id = auth.uid());
```

---

## Helper Functions

```sql
-- Generate booking reference: FS-MMDD-XXXX
CREATE OR REPLACE FUNCTION generate_booking_ref()
RETURNS TEXT AS $$
DECLARE
  ref TEXT;
BEGIN
  ref := 'FS-' ||
         TO_CHAR(NOW(), 'MMDD') || '-' ||
         UPPER(SUBSTR(MD5(RANDOM()::TEXT), 1, 4));
  RETURN ref;
END;
$$ LANGUAGE plpgsql;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all mutable tables
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_hotels_updated_at
  BEFORE UPDATE ON hotels FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```
