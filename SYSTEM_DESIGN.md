# SYSTEM_DESIGN.md — FractionalStay Deep System Design

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Core Problem: Hourly Availability & Concurrency

Unlike daily hotel bookings (check-in date = date), hourly bookings require **minute-precision conflict detection**.
Two guests must never book the same room for overlapping hours.

### The Overlap Problem

A booking overlaps another if:
```
booking_A.check_in  < booking_B.check_out
AND
booking_A.check_out > booking_B.check_in
```

This is the **interval overlap** predicate. We enforce it at the database level.

---

## 2. Booking Lifecycle State Machine

```
                    ┌──────────┐
                    │  PENDING │  ← Created, payment not captured
                    └────┬─────┘
                         │ Payment success (Stripe webhook)
                    ┌────▼─────┐
                    │CONFIRMED │  ← Booking guaranteed, room held
                    └────┬─────┘
                         │ Guest arrives, staff scans QR
                    ┌────▼─────┐
                    │CHECKED_IN│  ← Active stay
                    └────┬─────┘
                         │ check_out_at reached or manual
                    ┌────▼──────┐
                    │COMPLETED  │  ← Stay ended, review prompt sent
                    └───────────┘

         CONFIRMED ──► CANCELLED  (by guest or hotel, refund triggered)
         CONFIRMED ──► NO_SHOW    (guest never arrived, 30 min grace)
         PENDING   ──► EXPIRED    (payment not completed in 10 min)
```

---

## 3. Atomic Booking Creation (Anti-Double-Booking)

The critical path. All steps run inside a **PostgreSQL transaction**:

```sql
-- Inside a Supabase Edge Function (or API Route with service-role client)
BEGIN;

  -- Step 1: Lock the room row to prevent concurrent writes
  SELECT id FROM rooms
  WHERE id = $room_id
  FOR UPDATE;

  -- Step 2: Check for overlapping bookings
  SELECT COUNT(*) FROM bookings
  WHERE room_id = $room_id
    AND status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW')
    AND check_in_at  < $check_out_at   -- new end overlaps existing start
    AND check_out_at > $check_in_at;   -- new start overlaps existing end

  -- Step 3: If count > 0, ROLLBACK and return 409 Conflict
  -- Step 4: If count = 0, create booking + Stripe PaymentIntent
  INSERT INTO bookings (
    room_id, customer_id, hotel_id,
    check_in_at, check_out_at, duration_hours,
    status, total_amount, platform_fee, hotel_payout,
    payment_intent_id, booking_ref
  ) VALUES (...);

COMMIT;
```

**Additionally**, a PostgreSQL `EXCLUSION CONSTRAINT` acts as a final safety net:
```sql
-- Add the btree_gist extension
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE bookings ADD CONSTRAINT no_double_booking
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(check_in_at, check_out_at) WITH &&
  )
  WHERE (status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW'));
```

---

## 4. Pricing Engine

Pricing is computed server-side. Clients never calculate the final price — they receive it from the API.

### Price Calculation Flow

```
INPUT:
  room_type_id
  check_in_at (TIMESTAMPTZ)
  check_out_at (TIMESTAMPTZ)
  addon_ids[]

STEP 1: Fetch base_hourly_rate from room_types
STEP 2: Fetch applicable pricing_rules
  WHERE room_type_id = $id
    AND hour_start <= EXTRACT(HOUR FROM check_in_at)
    AND hour_end   >= EXTRACT(HOUR FROM check_out_at)
    AND (valid_from IS NULL OR valid_from <= check_in_at::date)
    AND (valid_to   IS NULL OR valid_to   >= check_out_at::date)

STEP 3: Apply rule (multiplier OR flat_rate_override)
  effective_rate = base_hourly_rate * multiplier
  OR
  effective_rate = flat_rate_override

STEP 4: Calculate subtotal
  duration_hours = EXTRACT(EPOCH FROM (check_out_at - check_in_at)) / 3600
  room_subtotal  = effective_rate * duration_hours

STEP 5: Add addon prices
  addon_total = SUM(addon.price * quantity)

STEP 6: Apply discount code if provided
  discount_amount = room_subtotal * discount.percentage / 100

STEP 7: Calculate platform fee
  platform_fee = (room_subtotal + addon_total - discount_amount) * commission_rate

STEP 8: Total
  total_amount  = room_subtotal + addon_total - discount_amount
  hotel_payout  = total_amount - platform_fee

OUTPUT: { subtotal, addon_total, discount, platform_fee, hotel_payout, total_amount }
```

---

## 5. Real-time Availability System

### How the Hotel Timeline Works

The hotel dashboard shows a **Gantt-style view** of all rooms × 24 hours. This must update in real-time as bookings come in.

**Implementation:**
```typescript
// Hotel dashboard subscribes to bookings channel for their hotel
const channel = supabase
  .channel(`hotel-${hotelId}-bookings`)
  .on(
    'postgres_changes',
    {
      event: '*',                    // INSERT, UPDATE, DELETE
      schema: 'public',
      table: 'bookings',
      filter: `hotel_id=eq.${hotelId}`,
    },
    (payload) => {
      // Invalidate TanStack Query cache → triggers re-fetch
      queryClient.invalidateQueries({ queryKey: ['bookings', hotelId] });
    }
  )
  .subscribe();
```

**Why not update state directly from payload?**
The payload may be partial. Always refetch the full canonical data from TanStack Query cache after invalidation.

---

## 6. Search System Design

### Search Query Structure
```
GET /api/search?
  city=Mumbai
  &lat=19.0760
  &lng=72.8777
  &radius_km=5
  &date=2026-10-15
  &check_in_hour=10        ← 10:00 AM
  &duration_hours=3
  &min_price=200
  &max_price=800
  &amenities=wifi,ac,parking
  &sort=price_asc
  &page=1
  &limit=20
```

### Search SQL (Simplified)
```sql
SELECT
  h.id, h.name, h.city, h.lat, h.lng, h.star_rating, h.images,
  rt.id as room_type_id, rt.name as room_type_name,
  -- Compute effective hourly rate with pricing rules
  COALESCE(pr.flat_rate_override, rt.base_hourly_rate * COALESCE(pr.multiplier, 1)) as hourly_rate,
  -- Count available rooms of this type for the requested slot
  (
    SELECT COUNT(*) FROM rooms r
    WHERE r.room_type_id = rt.id
    AND r.status = 'available'
    AND r.id NOT IN (
      SELECT b.room_id FROM bookings b
      WHERE b.status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW')
        AND b.check_in_at  < ($check_in_at + ($duration_hours || ' hours')::INTERVAL)
        AND b.check_out_at > $check_in_at
    )
  ) as available_rooms_count,
  -- Haversine distance
  (6371 * acos(
    cos(radians($lat)) * cos(radians(h.lat)) *
    cos(radians(h.lng) - radians($lng)) +
    sin(radians($lat)) * sin(radians(h.lat))
  )) AS distance_km

FROM hotels h
JOIN room_types rt ON rt.hotel_id = h.id
LEFT JOIN pricing_rules pr ON pr.room_type_id = rt.id
  AND pr.hour_start <= EXTRACT(HOUR FROM $check_in_at::timestamptz)
  AND pr.hour_end   >= EXTRACT(HOUR FROM $check_out_at::timestamptz)

WHERE h.city = $city
  AND h.is_active = true
  AND h.approved_at IS NOT NULL
  AND available_rooms_count > 0
  AND hourly_rate BETWEEN $min_price AND $max_price

ORDER BY [dynamic: price / distance / rating]
LIMIT $limit OFFSET ($page - 1) * $limit;
```

---

## 7. Payment Flow

```
Guest clicks "Pay Now"
        │
        ▼
POST /api/payments/create-intent
  → Server validates booking details
  → Runs pricing engine (canonical price)
  → Creates booking (status: PENDING)
  → Creates Stripe PaymentIntent
  → Returns { clientSecret, bookingId }
        │
        ▼
Client: Stripe.confirmPayment(clientSecret)
  → Stripe processes card
        │
        ├── Success ──► Stripe sends webhook to /api/payments/webhooks/stripe
        │                → Event: payment_intent.succeeded
        │                → Update booking status: PENDING → CONFIRMED
        │                → Send confirmation email + SMS
        │
        └── Failure ──► Client shows error
                         → Booking stays PENDING (expires in 10 min via cron)
```

**Why webhook instead of client-side redirect?**
Webhooks are the canonical source of truth. Network failures on the client cannot prevent a successful payment from confirming the booking.

### Stripe Connect (Hotel Payouts)

Hotels are **Connected Accounts** on Stripe. Platform collects full payment, then transfers hotel_payout after checkout:

```
Guest pays ₹600
  → Platform Stripe account receives ₹600
  → At booking COMPLETED:
      Stripe.transfers.create({
        amount: hotel_payout_in_paise,
        currency: 'inr',
        destination: hotel.stripe_connect_account_id,
      })
  → Platform retains platform_fee (₹60 at 10%)
```

---

## 8. Notification System

```
Trigger Event
     │
     ▼
Supabase Database Webhook (pg_notify or trigger)
     │
     ▼
Next.js API Route /api/webhooks/db-events
     │
     ├── Email → Resend (booking confirmation, review request)
     ├── SMS   → Twilio (OTP, check-in reminder 30 min before)
     └── Push  → Web Push API / FCM (future mobile app)
     │
     ▼
Insert into notifications table (for in-app bell icon)
```

### Notification Types

| Event | Email | SMS | In-App |
|---|:---:|:---:|:---:|
| Booking confirmed | ✅ | ✅ | ✅ |
| Check-in reminder (30 min) | ❌ | ✅ | ✅ |
| Booking cancelled | ✅ | ✅ | ✅ |
| Refund processed | ✅ | ❌ | ✅ |
| Review request | ✅ | ❌ | ✅ |
| Hotel approved | ✅ | ✅ | ✅ |
| New booking (hotel) | ❌ | ✅ | ✅ |
| Payout sent | ✅ | ❌ | ✅ |

---

## 9. Check-in / Check-out Flow

### QR Code Check-in

```
Booking Confirmed
    │
    ▼
Generate QR payload:
  { bookingId, bookingRef, expiresAt, hmacSignature }
  (HMAC signed with server secret — tamper-proof)
    │
    ▼
QR Code displayed in:
  - Email (as PNG attachment)
  - App "My Bookings" screen

At Hotel Front Desk:
  Staff opens Hotel Portal → Scanner screen
  Scans QR Code
    │
    ▼
POST /api/bookings/{id}/checkin
  → Verify HMAC signature
  → Verify booking status = CONFIRMED
  → Verify current time within [check_in_at - 15min, check_in_at + 30min]
  → Verify guest ID (if hotel policy requires)
  → Update status: CONFIRMED → CHECKED_IN
  → Update room status: available → occupied
```

---

## 10. ID Verification (Optional per Hotel)

Some hotels require government ID at check-in. Two modes:

**Mode A — Front Desk Manual** (default):
- Guest shows physical ID at front desk
- Staff visually verifies and notes it in booking

**Mode B — Digital Pre-verification** (premium hotels):
- Guest uploads ID photo during booking
- Stored encrypted in Supabase Storage (private bucket, signed URLs only)
- Auto-expires 30 days after checkout (GDPR / data minimization)

---

## 11. Performance Targets

| Metric | Target | How |
|---|---|---|
| Home page LCP | < 1.5s | ISR + Edge CDN |
| Search results | < 800ms | Indexed queries + TanStack Query cache |
| Booking creation | < 2s | Optimized transaction + Stripe |
| Hotel timeline (realtime) | < 500ms delay | Supabase Realtime |
| Mobile Time to Interactive | < 3s | Code splitting + lazy loading |
| Availability check API | < 200ms | Exclusion constraint index |

---

## 12. Database Indexes (Critical)

```sql
-- Availability lookup (most frequent query)
CREATE INDEX idx_bookings_room_time
  ON bookings (room_id, check_in_at, check_out_at)
  WHERE status NOT IN ('CANCELLED', 'EXPIRED', 'NO_SHOW');

-- Search by city
CREATE INDEX idx_hotels_city_active
  ON hotels (city, is_active, approved_at);

-- Geospatial search
CREATE INDEX idx_hotels_location
  ON hotels USING GIST (ll_to_earth(lat, lng));

-- Hotel dashboard queries
CREATE INDEX idx_bookings_hotel_date
  ON bookings (hotel_id, check_in_at);

-- Customer booking history
CREATE INDEX idx_bookings_customer
  ON bookings (customer_id, created_at DESC);
```
