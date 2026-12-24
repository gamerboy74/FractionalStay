# ARCHITECTURE.md — FractionalStay System Architecture

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Overview

FractionalStay is a **multi-tenant, multi-portal SaaS** built as a modular monolith on Next.js 15.
Three distinct portals share a single codebase and PostgreSQL database, isolated via Row-Level Security (RLS).

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FractionalStay                              │
│                                                                     │
│  ┌─────────────────┐  ┌──────────────────┐  ┌───────────────────┐  │
│  │ Customer Portal │  │ Hotel Mgr Portal │  │ Super Admin Panel │  │
│  │  (public pages) │  │  /hotel/*        │  │  /admin/*         │  │
│  └────────┬────────┘  └────────┬─────────┘  └─────────┬─────────┘  │
│           └───────────────────┬┘                       │            │
│                               ▼                        │            │
│                   ┌───────────────────────┐            │            │
│                   │  Next.js App Router   │◄───────────┘            │
│                   │  (API Routes + RSC)   │                         │
│                   └───────────┬───────────┘                         │
│                               │                                     │
│            ┌──────────────────┼──────────────────────┐              │
│            │                  │                      │              │
│   ┌────────▼──────┐  ┌────────▼──────┐  ┌───────────▼──────────┐   │
│   │   Supabase    │  │   Supabase    │  │     Supabase         │   │
│   │   PostgreSQL  │  │   Auth        │  │     Realtime         │   │
│   │   + RLS       │  │   (JWT/OAuth) │  │     (WebSockets)     │   │
│   └───────────────┘  └───────────────┘  └──────────────────────┘   │
│                                                                     │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │                 Third-Party Integrations                    │   │
│   │  Stripe Connect │ Resend │ Twilio │ Mapbox │ Cloudflare R2  │   │
│   └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Architectural Style

**Modular Monolith** — chosen over microservices for Phase 1 because:
- Reduced operational overhead (single Vercel deployment)
- Shared types across all portals (no proto/contract drift)
- Supabase handles scaling concerns (connection pooling, read replicas)
- Can be extracted into services later if needed

Each feature domain is **self-contained**:
```
features/
  bookings/     ← queries, mutations, types, server actions
  hotels/       ← queries, mutations, types, server actions
  auth/         ← queries, mutations, types, server actions
  payments/     ← Stripe helpers, webhook handlers
```

---

## 3. Next.js App Router Structure

```
app/
├── (public)/                     # No layout guard — public access
│   ├── page.tsx                  # Landing / Home
│   ├── search/
│   │   └── page.tsx              # Search results (SSR + client filters)
│   ├── hotels/
│   │   └── [hotelId]/
│   │       ├── page.tsx          # Hotel detail (SSG/ISR)
│   │       └── book/
│   │           └── page.tsx      # Booking checkout (client)
│   └── bookings/
│       └── [bookingId]/
│           └── confirmation/
│               └── page.tsx      # Post-booking confirmation
│
├── (auth)/                       # Unauthenticated-only
│   ├── login/page.tsx
│   ├── register/page.tsx
│   └── verify/page.tsx
│
├── (account)/                    # Requires CUSTOMER role
│   ├── layout.tsx                # Auth guard middleware
│   ├── bookings/page.tsx
│   ├── profile/page.tsx
│   └── reviews/page.tsx
│
├── (hotel)/                      # Requires HOTEL_OWNER or HOTEL_STAFF
│   ├── layout.tsx                # Auth guard + role check
│   ├── onboarding/               # Multi-step hotel registration wizard
│   │   └── [step]/page.tsx
│   ├── dashboard/page.tsx        # KPIs + timeline
│   ├── rooms/
│   │   ├── page.tsx              # Room list
│   │   └── [roomId]/page.tsx    # Edit room
│   ├── bookings/page.tsx
│   ├── revenue/page.tsx
│   ├── staff/page.tsx
│   └── settings/page.tsx
│
├── (admin)/                      # Requires SUPER_ADMIN role
│   ├── layout.tsx
│   ├── page.tsx                  # Platform dashboard
│   ├── hotels/
│   │   ├── page.tsx              # All hotels + approval queue
│   │   └── [hotelId]/page.tsx
│   ├── users/page.tsx
│   ├── bookings/page.tsx
│   ├── financials/page.tsx
│   └── settings/page.tsx
│
└── api/
    ├── bookings/
    │   ├── route.ts              # POST /api/bookings (create booking)
    │   └── [id]/
    │       ├── route.ts          # GET/PATCH/DELETE
    │       └── cancel/route.ts
    ├── availability/
    │   └── route.ts              # GET /api/availability?roomId&date&hours
    ├── hotels/
    │   └── [id]/
    │       └── approve/route.ts  # POST (admin only)
    ├── payments/
    │   ├── create-intent/route.ts
    │   └── webhooks/
    │       └── stripe/route.ts   # Stripe webhook receiver
    └── uploads/
        └── route.ts              # Signed URL generation for Storage
```

---

## 4. Data Flow Patterns

### 4.1 Server Components (read-heavy, SEO pages)
```
Browser → Next.js Server → Supabase (server client) → RSC HTML
```
Used for: Hotel detail pages, search results (initial load), landing page.

### 4.2 Client Components with TanStack Query (interactive)
```
Browser (TanStack Query) → Next.js API Route → Supabase → JSON
```
Used for: Availability calendar, real-time booking timeline, filters.

### 4.3 Server Actions (mutations)
```
Client Form → Server Action → Supabase (service-role) → Redirect/Response
```
Used for: Create booking, hotel onboarding steps, profile updates.

### 4.4 Supabase Realtime (push updates)
```
Supabase Postgres WAL → Supabase Realtime → WebSocket → Client
```
Used for: Hotel dashboard booking timeline (live updates when room is booked).

---

## 5. Authentication Architecture

```
┌──────────┐   1. Login request   ┌──────────────────┐
│  Client  │ ─────────────────── ▶│ Supabase Auth    │
│          │                      │ (JWT issued)      │
│          │ ◀─────────────────── │                  │
│          │   2. JWT + Refresh   └──────────────────┘
│          │
│          │   3. API request + JWT header
│          │ ─────────────────── ▶ Next.js Middleware
│          │                        ↓
│          │                      Verifies JWT
│          │                      Reads role from JWT claims
│          │                      Routes to correct portal layout
│          │
│          │   4. Supabase query (RLS checks JWT automatically)
│          │ ─────────────────── ▶ Supabase PostgreSQL
│          │ ◀─────────────────── (Only returns rows user owns)
└──────────┘
```

**JWT Custom Claims** (set via Supabase hook on user creation):
```json
{
  "sub": "user-uuid",
  "role": "HOTEL_OWNER",
  "org_id": "org-uuid",
  "hotel_ids": ["hotel-uuid-1", "hotel-uuid-2"]
}
```

---

## 6. State Management Architecture

```
                    ┌──────────────────────────────┐
                    │     APPLICATION STATE         │
                    └──────────────────────────────┘
                              │
          ┌───────────────────┼────────────────────┐
          │                   │                    │
   ┌──────▼──────┐   ┌────────▼────────┐   ┌──────▼──────┐
   │  TanStack   │   │    Zustand      │   │  URL State  │
   │  Query      │   │    Stores       │   │  (nuqs)     │
   │             │   │                 │   │             │
   │ • Hotel list│   │ • Booking wizard│   │ • Search    │
   │ • Availability   │ • UI toggles   │   │   filters   │
   │ • Bookings  │   │ • Selected slot │   │ • Sort/page │
   │ • User data │   │ • Search draft  │   │             │
   └─────────────┘   └─────────────────┘   └─────────────┘
         │
   SOURCE OF TRUTH
   (Supabase DB)
```

**Rule**: Never put server data in Zustand. Zustand = ephemeral UI state only.

---

## 7. Deployment Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Vercel                          │
│                                                     │
│  ┌─────────────────────────────────────────────┐    │
│  │           Next.js Application               │    │
│  │  Edge Middleware → App Router → API Routes  │    │
│  └───────────────────────┬─────────────────────┘    │
│                          │                          │
│  ┌───────────────────────▼─────────────────────┐    │
│  │           Vercel Edge Network               │    │
│  │  (CDN for static assets + ISR cache)        │    │
│  └─────────────────────────────────────────────┘    │
└──────────────────────────┬──────────────────────────┘
                           │
          ┌────────────────┼────────────────┐
          │                │                │
   ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
   │  Supabase   │  │   Stripe    │  │  External   │
   │  (DB+Auth+  │  │  (Payments) │  │  (Resend,   │
   │   Realtime) │  │             │  │  Twilio,    │
   └─────────────┘  └─────────────┘  │  Mapbox)    │
                                     └─────────────┘
```

**Environments:**
- `main` branch → Production (`fractionalstay.com`)
- `develop` branch → Staging (`staging.fractionalstay.com`)
- Feature branches → Preview deployments (Vercel)

---

## 8. Caching Strategy

| Data | Strategy | TTL |
|---|---|---|
| Hotel listing page | ISR (Next.js) | 60 seconds |
| Hotel detail page | ISR | 300 seconds |
| Search results | TanStack Query | 30 seconds |
| Room availability | TanStack Query | 10 seconds (stale) |
| Booking timeline | Supabase Realtime | Push (no cache) |
| User profile | TanStack Query | 5 minutes |
| Admin analytics | TanStack Query | 60 seconds |

---

## 9. Error Handling Strategy

```
                   User Action
                       │
              ┌────────▼────────┐
              │  Client Validation│ ← Zod schema
              └────────┬────────┘
                       │ pass
              ┌────────▼────────┐
              │  API Route /    │ ← Server Action
              │  Server Action  │
              └────────┬────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
   ┌────▼────┐   ┌──────▼─────┐  ┌────▼────┐
   │Supabase │   │  Stripe    │  │External │
   │  Error  │   │   Error    │  │  Error  │
   └────┬────┘   └──────┬─────┘  └────┬────┘
        └──────────────┬┘             │
                       ▼              │
              ┌────────────────┐      │
              │  Error Logger  │◄─────┘
              │  (Sentry)      │
              └────────┬───────┘
                       │
              ┌────────▼────────┐
              │  User-friendly  │
              │  Error Response │
              └─────────────────┘
```

---

## 10. Scalability Considerations

| Concern | Current Solution | Scale-up Path |
|---|---|---|
| DB connections | Supabase connection pooling (PgBouncer) | Increase pool size |
| Read load | ISR + TanStack Query caching | Read replicas via Supabase |
| Double-booking | DB-level `SELECT FOR UPDATE` | No change needed |
| Image storage | Supabase Storage | Cloudflare R2 + CDN |
| Email volume | Resend | SendGrid at scale |
| Real-time load | Supabase Realtime | Dedicated channel per hotel |
