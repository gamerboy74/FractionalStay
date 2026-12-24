# IMPLEMENTATION_GUIDE.md — FractionalStay Developer Guide

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Prerequisites

| Tool | Minimum Version | Install |
|---|---|---|
| Node.js | 20 LTS | https://nodejs.org |
| pnpm | 9.x | `npm i -g pnpm` |
| Supabase CLI | latest | `npm i -g supabase` |
| Git | 2.40+ | https://git-scm.com |

---

## 2. Initial Project Setup

### 2.1 Create Next.js App

```bash
pnpm create next-app@latest fractional-stay \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir=false \
  --import-alias="@/*"

cd fractional-stay
```

### 2.2 Install Core Dependencies

```bash
# UI & Animation
pnpm add framer-motion lucide-react clsx tailwind-merge

# Supabase
pnpm add @supabase/supabase-js @supabase/ssr

# State Management
pnpm add @tanstack/react-query @tanstack/react-query-devtools zustand

# Forms & Validation
pnpm add react-hook-form @hookform/resolvers zod

# Payments
pnpm add stripe @stripe/stripe-js @stripe/react-stripe-js

# Maps
pnpm add mapbox-gl react-map-gl

# Dates (timezone-safe)
pnpm add date-fns date-fns-tz

# Email & SMS
pnpm add resend

# Notifications
pnpm add sonner

# QR Code
pnpm add qrcode react-qr-code

# URL state
pnpm add nuqs

# Dev tools
pnpm add -D @types/node @types/qrcode
pnpm add -D supabase
```

### 2.3 Supabase Project Setup

```bash
# Login to Supabase
supabase login

# Link to your project
supabase link --project-ref <your-project-ref>

# Pull existing schema if any
supabase db pull

# Apply migrations
supabase db push
```

### 2.4 Environment Variables

Create `.env.local` (copy from `.env.example`):

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

QR_HMAC_SECRET=

RESEND_API_KEY=

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

NEXT_PUBLIC_MAPBOX_TOKEN=

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 3. Project Structure — Detailed

```
fractional-stay/
│
├── app/
│   ├── (public)/
│   │   ├── layout.tsx              # Public layout (navbar + footer)
│   │   ├── page.tsx                # Landing page
│   │   ├── search/page.tsx
│   │   ├── hotels/[hotelId]/
│   │   │   ├── page.tsx
│   │   │   └── book/page.tsx
│   │   └── bookings/[bookingId]/confirmation/page.tsx
│   │
│   ├── (auth)/
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── verify/page.tsx
│   │
│   ├── (account)/
│   │   ├── layout.tsx              # Requires auth
│   │   ├── bookings/page.tsx
│   │   ├── profile/page.tsx
│   │   └── reviews/page.tsx
│   │
│   ├── (hotel)/
│   │   ├── layout.tsx              # Requires HOTEL_OWNER or HOTEL_STAFF
│   │   ├── onboarding/
│   │   │   ├── [step]/page.tsx
│   │   │   └── layout.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── rooms/
│   │   │   ├── page.tsx
│   │   │   └── [roomId]/page.tsx
│   │   ├── bookings/page.tsx
│   │   ├── revenue/page.tsx
│   │   ├── staff/page.tsx
│   │   └── settings/page.tsx
│   │
│   ├── (admin)/
│   │   ├── layout.tsx              # Requires SUPER_ADMIN + 2FA
│   │   ├── page.tsx
│   │   ├── hotels/
│   │   │   ├── page.tsx
│   │   │   └── [hotelId]/page.tsx
│   │   ├── users/page.tsx
│   │   ├── bookings/page.tsx
│   │   ├── financials/page.tsx
│   │   └── settings/page.tsx
│   │
│   ├── api/
│   │   ├── bookings/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── cancel/route.ts
│   │   │       └── checkin/route.ts
│   │   ├── search/route.ts
│   │   ├── availability/route.ts
│   │   ├── hotels/[id]/route.ts
│   │   ├── payments/
│   │   │   ├── create-intent/route.ts
│   │   │   └── webhooks/stripe/route.ts
│   │   ├── hotel/
│   │   │   ├── onboarding/
│   │   │   │   ├── organization/route.ts
│   │   │   │   └── property/route.ts
│   │   │   └── [id]/
│   │   │       ├── rooms/route.ts
│   │   │       ├── dashboard/route.ts
│   │   │       └── approve/route.ts
│   │   ├── admin/
│   │   │   ├── analytics/route.ts
│   │   │   └── payouts/route.ts
│   │   └── uploads/route.ts
│   │
│   ├── layout.tsx                  # Root layout (fonts, providers)
│   ├── globals.css
│   └── not-found.tsx
│
├── components/
│   ├── ui/                         # Primitive reusable components
│   │   ├── glass-card.tsx
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── badge.tsx
│   │   ├── modal.tsx
│   │   ├── skeleton.tsx
│   │   ├── toast.tsx
│   │   └── index.ts
│   │
│   ├── booking/
│   │   ├── hour-picker.tsx         # Signature component
│   │   ├── booking-summary.tsx
│   │   ├── booking-card.tsx        # In account/bookings
│   │   ├── qr-display.tsx
│   │   └── checkout-form.tsx
│   │
│   ├── hotel/
│   │   ├── hotel-card.tsx          # Search result card
│   │   ├── hotel-gallery.tsx       # Image carousel
│   │   ├── room-type-card.tsx
│   │   ├── availability-bar.tsx    # 24hr availability view
│   │   ├── review-card.tsx
│   │   └── amenity-badge.tsx
│   │
│   ├── dashboard/
│   │   ├── booking-timeline.tsx    # Hotel Gantt view
│   │   ├── kpi-tile.tsx
│   │   ├── revenue-chart.tsx
│   │   └── bookings-table.tsx
│   │
│   ├── admin/
│   │   ├── approval-queue.tsx
│   │   ├── platform-kpis.tsx
│   │   └── payout-table.tsx
│   │
│   ├── layout/
│   │   ├── navbar.tsx
│   │   ├── hotel-sidebar.tsx
│   │   ├── admin-sidebar.tsx
│   │   └── footer.tsx
│   │
│   └── providers/
│       ├── query-provider.tsx      # TanStack Query provider
│       ├── auth-provider.tsx       # Supabase auth context
│       └── index.tsx
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser client
│   │   ├── server.ts               # Server client (service role)
│   │   └── middleware.ts           # Middleware client
│   │
│   ├── stripe/
│   │   ├── client.ts               # Stripe server instance
│   │   └── helpers.ts
│   │
│   ├── queries/                    # TanStack Query hooks
│   │   ├── use-search.ts
│   │   ├── use-hotel.ts
│   │   ├── use-availability.ts
│   │   ├── use-bookings.ts
│   │   └── use-dashboard.ts
│   │
│   ├── pricing.ts                  # Server-side pricing engine
│   ├── qr.ts                       # QR payload generation/verification
│   ├── notifications.ts            # Email/SMS helpers
│   └── utils.ts
│
├── stores/
│   ├── booking-store.ts            # Active booking flow state
│   ├── search-store.ts             # Search filters + map state
│   └── ui-store.ts                 # Modals, sidebar, toasts
│
├── types/
│   ├── database.types.ts           # Auto-generated by Supabase CLI
│   ├── api.types.ts                # Request/response types
│   └── index.ts
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_extensions.sql
│   │   ├── 002_profiles.sql
│   │   ├── 003_organizations.sql
│   │   ├── 004_hotels.sql
│   │   ├── 005_rooms.sql
│   │   ├── 006_bookings.sql
│   │   ├── 007_reviews.sql
│   │   ├── 008_rls_policies.sql
│   │   └── 009_indexes.sql
│   └── seed.sql
│
├── middleware.ts                   # Next.js edge middleware (auth guards)
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

---

## 4. Coding Conventions

### 4.1 TypeScript Rules

```typescript
// ✅ DO: Use types from generated database types
import type { Tables } from '@/types/database.types';
type Hotel = Tables<'hotels'>;

// ✅ DO: Zod schemas for all API input
const CreateBookingSchema = z.object({
  room_type_id: z.string().uuid(),
  check_in_at: z.string().datetime({ offset: true }),
  duration_hours: z.number().min(1).max(12),
});

// ❌ DON'T: any types
const data: any = await fetch(...); // Never

// ❌ DON'T: non-null assertions without checking
const id = user!.id; // Dangerous
```

### 4.2 State Management Rules

```typescript
// ✅ Server data → TanStack Query (NEVER Zustand)
const { data: hotels } = useQuery({
  queryKey: ['search', filters],
  queryFn: () => searchHotels(filters),
  staleTime: 30_000,
});

// ✅ UI state → Zustand
const { setSelectedDuration, selectedDuration } = useBookingStore();

// ❌ DON'T: Store API data in Zustand
const bookingStore = create(() => ({
  hotels: [], // Wrong — use TanStack Query
}));
```

### 4.3 API Route Pattern

```typescript
// app/api/bookings/route.ts
import { createServiceClient } from '@/lib/supabase/server';
import { CreateBookingSchema } from '@/lib/schemas';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  // 1. Parse + validate body
  const body = await req.json();
  const parsed = CreateBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error }, { status: 400 });
  }

  // 2. Get authenticated user
  const supabase = createServiceClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // 3. Business logic
  try {
    const booking = await createBookingAtomic({ ...parsed.data, customer_id: user.id });
    return NextResponse.json(booking, { status: 201 });
  } catch (err) {
    if (err.code === 'slot_taken') {
      return NextResponse.json({ error: 'Slot no longer available', code: 'CONFLICT' }, { status: 409 });
    }
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```

### 4.4 Component Pattern

```typescript
// components/hotel/hotel-card.tsx
'use client';
import { motion } from 'framer-motion';
import { Star, MapPin, Clock } from 'lucide-react';
import { scaleIn } from '@/lib/motion';
import type { HotelSearchResult } from '@/types/api.types';

interface HotelCardProps {
  hotel: HotelSearchResult;
  onClick?: () => void;
}

export function HotelCard({ hotel, onClick }: HotelCardProps) {
  return (
    <motion.article
      variants={scaleIn}
      whileHover={{ y: -4 }}
      className="glass-card p-4 cursor-pointer"
      onClick={onClick}
    >
      {/* ... */}
    </motion.article>
  );
}
```

---

## 5. Git Branching Strategy

```
main          → Production (protected, squash merge only)
  └─ develop  → Staging (CI/CD to staging.fractionalstay.com)
       └─ feature/US-C01-search-page     (feature branches)
       └─ fix/US-H03-timeline-lag        (bug fixes)
       └─ chore/update-deps              (maintenance)
```

### Commit Message Format (Conventional Commits)
```
feat(search): add duration filter chip component
fix(booking): prevent double-booking on concurrent requests
docs(security): add QR HMAC verification section
chore(deps): upgrade TanStack Query to v5.1.0
```

---

## 6. Development Phase Plan

### Phase 1 — Foundation (Days 1–7)
- [ ] Project scaffolding (Next.js + Tailwind v4 + TypeScript)
- [ ] Design system: `globals.css` with all CSS tokens
- [ ] Supabase project setup + all migrations
- [ ] Auth flows: login, register, role selection
- [ ] Middleware: route protection per role
- [ ] Component library: glass-card, button, input, badge, skeleton
- [ ] Providers: TanStack Query, Supabase auth

### Phase 2 — Customer Experience (Days 8–18)
- [ ] Landing page (hero, search widget, categories, featured hotels)
- [ ] Search results page with filters
- [ ] Hotel detail page (gallery, room types, availability bar)
- [ ] **Hour picker component** (the signature feature)
- [ ] Booking checkout page (Stripe integration)
- [ ] Booking confirmation + QR code display
- [ ] Account bookings page

### Phase 3 — Hotel Owner Portal (Days 19–28)
- [ ] Hotel onboarding wizard (6 steps)
- [ ] Hotel dashboard (KPI tiles + revenue chart)
- [ ] **Booking timeline** (Gantt + Supabase Realtime)
- [ ] Room management CRUD
- [ ] Pricing rules editor
- [ ] Staff invitation system
- [ ] Review management

### Phase 4 — Admin Panel (Days 29–35)
- [ ] Super admin dashboard (platform KPIs)
- [ ] Hotel approval queue
- [ ] All-platform booking log
- [ ] User management (ban/verify)
- [ ] Payout management (Stripe Connect trigger)
- [ ] 2FA enforcement

### Phase 5 — Polish (Days 36–42)
- [ ] Framer Motion page transitions
- [ ] Mobile responsive audit
- [ ] Lighthouse performance optimisation
- [ ] SEO: meta, OG, structured data for hotel pages
- [ ] Error boundaries + not-found pages
- [ ] Comprehensive .env.example
- [ ] Supabase seed data
- [ ] README final

---

## 7. Testing Strategy

### Unit Tests (Vitest)
```
lib/pricing.test.ts         ← Pricing engine
lib/qr.test.ts              ← QR sign/verify
components/hour-picker.test.tsx
```

### Integration Tests (Playwright)
```
e2e/customer-booking-flow.spec.ts
e2e/hotel-onboarding.spec.ts
e2e/admin-approval.spec.ts
```

### API Tests (Hoppscotch / Thunder Client collections)
- Available in `docs/api-tests/` — import into Hoppscotch

---

## 8. Deployment Checklist

Before pushing to production:

- [ ] All env vars set in Vercel project settings
- [ ] Stripe webhook URL updated to production endpoint
- [ ] Supabase RLS verified with `supabase db lint`
- [ ] Stripe Connect webhook events registered
- [ ] Mapbox token domain-restricted to production domain
- [ ] Resend domain verified
- [ ] `NEXT_PUBLIC_APP_URL` set to production URL
- [ ] CSP headers tested (no blocked resources)
- [ ] Admin account created + 2FA enrolled
- [ ] Seed data removed from production DB
- [ ] Error monitoring (Sentry) configured
