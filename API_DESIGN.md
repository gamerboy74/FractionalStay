# API_DESIGN.md — FractionalStay API Reference

> Last updated: 2026-10-04 | Version: 1.0.0
> Base URL: `/api` (Next.js API Routes + Server Actions)

---

## Conventions

- All dates/times: ISO 8601 with timezone (`2026-10-15T10:00:00+05:30`)
- Currency: integer paise for Stripe, decimal rupees in responses
- Errors: `{ error: string, code: string, details?: unknown }`
- Auth: Supabase JWT via `Authorization: Bearer <token>` or cookie
- Pagination: `{ data: [], total: number, page: number, limit: number }`

---

## Authentication Routes

### POST /api/auth/register
Register new user. Role selected via `intent` field.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "secure_password",
  "full_name": "Ravi Kumar",
  "phone": "+919876543210",
  "intent": "customer" | "hotel_owner"
}
```

**Response 201:**
```json
{
  "user": { "id": "uuid", "email": "...", "role": "CUSTOMER" },
  "message": "Verification email sent"
}
```

---

### POST /api/auth/login
```json
{ "email": "...", "password": "..." }
```

**Response 200:**
```json
{
  "access_token": "jwt...",
  "refresh_token": "...",
  "user": { "id": "...", "role": "CUSTOMER", "full_name": "..." }
}
```

---

## Search & Discovery

### GET /api/search
Search available rooms for a given time slot.

**Query Parameters:**

| Param | Type | Required | Description |
|---|---|---|---|
| `city` | string | Yes | City name |
| `date` | string | Yes | YYYY-MM-DD |
| `check_in_time` | string | Yes | HH:MM (24h) |
| `duration_hours` | number | Yes | 1–12 |
| `lat` | number | No | For distance sort |
| `lng` | number | No | For distance sort |
| `radius_km` | number | No | Default 10 |
| `min_price` | number | No | Per hour INR |
| `max_price` | number | No | Per hour INR |
| `amenities` | string | No | Comma-separated |
| `category` | string | No | hotel, guest_house, etc. |
| `sort` | string | No | `price_asc`, `price_desc`, `distance`, `rating` |
| `page` | number | No | Default 1 |
| `limit` | number | No | Default 20, max 50 |

**Response 200:**
```json
{
  "data": [
    {
      "hotel_id": "uuid",
      "hotel_name": "The Grand Suite",
      "city": "Mumbai",
      "address": "Bandra West, Mumbai",
      "lat": 19.0596,
      "lng": 72.8295,
      "star_rating": 4,
      "distance_km": 2.3,
      "images": ["https://..."],
      "average_rating": 4.7,
      "review_count": 142,
      "amenities": ["wifi", "ac", "parking"],
      "room_types": [
        {
          "room_type_id": "uuid",
          "name": "Deluxe AC",
          "capacity": 2,
          "hourly_rate": 450,
          "available_rooms_count": 3,
          "images": ["https://..."],
          "amenities": ["ac", "tv", "wifi"]
        }
      ]
    }
  ],
  "total": 84,
  "page": 1,
  "limit": 20
}
```

---

### GET /api/availability
Check slot availability for a specific room type.

**Query Parameters:**
| Param | Type | Required |
|---|---|---|
| `room_type_id` | UUID | Yes |
| `date` | YYYY-MM-DD | Yes |

**Response 200:**
```json
{
  "room_type_id": "uuid",
  "date": "2026-10-15",
  "slots": [
    { "hour": 0,  "available_count": 2 },
    { "hour": 1,  "available_count": 2 },
    { "hour": 6,  "available_count": 0 },
    ...
  ]
}
```

---

### GET /api/hotels/:id
Full hotel detail page data.

**Response 200:**
```json
{
  "id": "uuid",
  "name": "The Grand Suite",
  "description": "...",
  "address": "...",
  "city": "Mumbai",
  "lat": 19.06,
  "lng": 72.83,
  "star_rating": 4,
  "category": "hotel",
  "amenities": ["wifi", "ac", "parking", "restaurant"],
  "images": ["https://..."],
  "check_in_policy": "Government ID required",
  "house_rules": "No smoking. Check-in 15 min early allowed.",
  "cancellation_policy": "1_hour",
  "average_rating": 4.7,
  "review_count": 142,
  "room_types": [ { ...full room type objects... } ],
  "addons": [
    { "id": "uuid", "name": "Breakfast", "price": 299 },
    { "id": "uuid", "name": "Workspace Kit", "price": 199 }
  ],
  "reviews": [
    {
      "id": "uuid",
      "customer_name": "Priya S.",
      "avatar_url": "...",
      "rating": 5,
      "comment": "Clean room, exactly as shown.",
      "created_at": "2026-09-30T14:22:00Z"
    }
  ]
}
```

---

## Bookings

### POST /api/bookings
Create a new booking (atomic — runs in transaction).

**Auth:** Required (CUSTOMER)

**Request:**
```json
{
  "room_type_id": "uuid",
  "hotel_id": "uuid",
  "check_in_at": "2026-10-15T10:00:00+05:30",
  "check_out_at": "2026-10-15T14:00:00+05:30",
  "guests_count": 1,
  "addon_ids": ["uuid-breakfast"],
  "discount_code": "FIRST10"
}
```

**Response 201:**
```json
{
  "booking_id": "uuid",
  "booking_ref": "FS-1015-A3B7",
  "status": "PENDING",
  "room_subtotal": 1800.00,
  "addon_total": 299.00,
  "discount_amount": 209.90,
  "platform_fee": 188.91,
  "hotel_payout": 1700.19,
  "total_amount": 1889.10,
  "payment_intent": {
    "client_secret": "pi_xxx_secret_xxx",
    "amount": 188910,
    "currency": "inr"
  }
}
```

**Errors:**
- `409 Conflict` — Slot no longer available
- `400 Bad Request` — Duration outside min/max bounds
- `422 Unprocessable` — Invalid discount code

---

### GET /api/bookings
List customer's own bookings.

**Auth:** Required

**Query Params:** `status`, `page`, `limit`

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "booking_ref": "FS-1015-A3B7",
      "hotel_name": "The Grand Suite",
      "room_type_name": "Deluxe AC",
      "hotel_image": "https://...",
      "check_in_at": "2026-10-15T10:00:00+05:30",
      "check_out_at": "2026-10-15T14:00:00+05:30",
      "duration_hours": 4,
      "total_amount": 1889.10,
      "status": "CONFIRMED"
    }
  ],
  "total": 12,
  "page": 1,
  "limit": 10
}
```

---

### GET /api/bookings/:id
Full booking detail + QR code payload.

**Auth:** Required (owner or hotel staff)

**Response 200:**
```json
{
  "id": "uuid",
  "booking_ref": "FS-1015-A3B7",
  "status": "CONFIRMED",
  "hotel": { "id": "...", "name": "...", "address": "..." },
  "room": { "id": "...", "room_number": "204", "floor": 2 },
  "room_type": { "name": "Deluxe AC" },
  "check_in_at": "2026-10-15T10:00:00+05:30",
  "check_out_at": "2026-10-15T14:00:00+05:30",
  "duration_hours": 4,
  "guests_count": 1,
  "total_amount": 1889.10,
  "qr_payload": "FS-1015-A3B7:1760568000:hmac_signature_hex",
  "addons": [{ "name": "Breakfast", "price": 299 }]
}
```

---

### PATCH /api/bookings/:id/cancel
Cancel a booking.

**Auth:** Required (booking owner or hotel manager)

**Request:**
```json
{ "reason": "Change of plans" }
```

**Response 200:**
```json
{
  "booking_id": "uuid",
  "status": "CANCELLED",
  "refund_amount": 1889.10,
  "refund_id": "re_xxx"
}
```

---

### POST /api/bookings/:id/checkin
Mark booking as checked-in (hotel staff).

**Auth:** Required (HOTEL_STAFF or HOTEL_OWNER)

**Request:**
```json
{ "qr_payload": "FS-1015-A3B7:1760568000:hmac_signature_hex" }
```

**Response 200:**
```json
{
  "booking_id": "uuid",
  "status": "CHECKED_IN",
  "room_number": "204",
  "checked_in_at": "2026-10-15T10:03:00+05:30"
}
```

---

## Payments

### POST /api/payments/create-intent
Creates Stripe PaymentIntent for a pending booking.

> Usually called internally by POST /api/bookings. Exposed separately for retry scenarios.

**Request:** `{ "booking_id": "uuid" }`

**Response 200:**
```json
{
  "client_secret": "pi_xxx_secret_xxx",
  "amount": 188910,
  "currency": "inr"
}
```

---

### POST /api/payments/webhooks/stripe
Stripe webhook receiver. Validates signature, processes events.

**Handled Events:**
- `payment_intent.succeeded` → PENDING → CONFIRMED
- `payment_intent.payment_failed` → stays PENDING (expires via cron)
- `transfer.created` → record payout transfer in DB
- `account.updated` → update Connect account status

---

## Hotel Management (Hotel Owner)

### POST /api/hotel/onboarding/organization
Step 1: Create organization.

**Auth:** Required (HOTEL_OWNER role)

**Request:**
```json
{
  "name": "Sharma Hotels Pvt Ltd",
  "business_reg_number": "U55101MH2020PTC123456",
  "gstin": "27AABCS1429B1ZB",
  "bank_account_name": "Sharma Hotels Pvt Ltd"
}
```

---

### POST /api/hotel/onboarding/property
Step 2: Register a hotel property.

```json
{
  "org_id": "uuid",
  "name": "The Grand Suite",
  "address": "14 Linking Road, Bandra West",
  "city": "Mumbai",
  "state": "Maharashtra",
  "pincode": "400050",
  "lat": 19.0596,
  "lng": 72.8295,
  "star_rating": 4,
  "category": "hotel",
  "amenities": ["wifi", "ac", "parking"],
  "check_in_policy": "Government photo ID required",
  "cancellation_policy": "1_hour"
}
```

---

### POST /api/hotel/:id/rooms
Add a room type to a hotel.

```json
{
  "name": "Deluxe AC",
  "description": "...",
  "capacity": 2,
  "base_hourly_rate": 450,
  "min_hours": 1,
  "max_hours": 12,
  "amenities": ["ac", "tv", "minibar"],
  "units_count": 5   // creates 5 room records
}
```

---

### GET /api/hotel/:id/dashboard
Hotel owner dashboard summary data.

**Response 200:**
```json
{
  "today": {
    "bookings_count": 14,
    "revenue": 8400.00,
    "avg_duration_hours": 3.2,
    "occupancy_rate": 0.65
  },
  "week": { "bookings_count": 87, "revenue": 52000.00 },
  "timeline": [
    {
      "room_id": "uuid",
      "room_number": "101",
      "room_type": "Deluxe AC",
      "bookings": [
        {
          "booking_ref": "FS-1004-X9Y2",
          "check_in_at": "...",
          "check_out_at": "...",
          "status": "CONFIRMED",
          "customer_name": "Priya S."
        }
      ]
    }
  ]
}
```

---

## Admin Routes (SUPER_ADMIN only)

### GET /api/admin/hotels?status=pending
List hotels pending approval.

### POST /api/admin/hotels/:id/approve
Approve a hotel. Sets `approved_at` = NOW().

### POST /api/admin/hotels/:id/reject
```json
{ "reason": "Incomplete documentation" }
```

### GET /api/admin/analytics
Platform-wide analytics.

**Response 200:**
```json
{
  "gmv_today": 284000.00,
  "platform_revenue_today": 28400.00,
  "bookings_today": 142,
  "active_hotels": 38,
  "new_customers_today": 27,
  "top_cities": [
    { "city": "Mumbai", "bookings": 54 },
    { "city": "Delhi", "bookings": 38 }
  ]
}
```

### POST /api/admin/payouts/trigger
Trigger payout calculation for a date range and initiate Stripe transfers.

```json
{
  "period_start": "2026-09-01",
  "period_end": "2026-09-30",
  "org_ids": ["uuid1", "uuid2"]  // optional filter
}
```

---

## Uploads

### POST /api/uploads/signed-url
Get a signed URL to upload directly to Supabase Storage.

**Request:**
```json
{
  "bucket": "hotel-images" | "id-documents",
  "filename": "lobby.jpg",
  "content_type": "image/jpeg",
  "hotel_id": "uuid"
}
```

**Response 200:**
```json
{
  "upload_url": "https://xxx.supabase.co/storage/v1/object/...",
  "public_url": "https://xxx.supabase.co/storage/v1/object/public/hotel-images/..."
}
```
