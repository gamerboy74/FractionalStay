# SECURITY.md — FractionalStay Security Architecture

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Threat Model

| Threat | Impact | Mitigation |
|---|---|---|
| **Double booking** | Revenue / trust loss | DB exclusion constraint + `SELECT FOR UPDATE` |
| **Price tampering** | Revenue loss | Server-side pricing engine only |
| **Unauthorised booking access** | Privacy breach | RLS + JWT role claims |
| **Fake QR codes** | Fraudulent check-in | HMAC-signed QR payload |
| **Cross-tenant data leak** | GDPR violation | Supabase RLS on all tables |
| **Payment fraud** | Financial loss | Stripe fraud tools + 3DS |
| **Admin impersonation** | Full compromise | 2FA required for SUPER_ADMIN |
| **Stripe webhook forgery** | Fake confirmations | `stripe.webhooks.constructEvent` sig verify |
| **IDOR** | Data exposure | Resource ownership checked in API + RLS |
| **Stored XSS** | Account takeover | DOMPurify on user content; CSP headers |
| **SQL injection** | Data breach | Parameterised queries only (Supabase SDK) |
| **Brute force** | Account takeover | Supabase Auth rate limiting + captcha |
| **Exposed secrets** | Full system compromise | Secrets in env vars, never committed |

---

## 2. Authentication Architecture

### 2.1 Supabase Auth (Primary)

```
All auth is delegated to Supabase Auth.
Supported methods:
  - Email + Password (with email verification)
  - Google OAuth 2.0
  - Phone OTP (Twilio via Supabase)
  - Magic Link (passwordless email)

JWT issued by Supabase contains:
  {
    "sub": "user-uuid",              // auth.uid()
    "role": "authenticated",         // Supabase built-in
    "app_metadata": {
      "fs_role": "HOTEL_OWNER",      // custom claim
      "org_id": "org-uuid",
      "hotel_ids": ["uuid1", "uuid2"]
    }
  }
```

### 2.2 Custom Claims via Supabase Hook

```sql
-- Supabase Auth Hook: customize_access_token
CREATE OR REPLACE FUNCTION auth.custom_access_token_hook(event jsonb)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  claims    jsonb;
  profile   record;
BEGIN
  SELECT p.role, o.id as org_id
  INTO profile
  FROM profiles p
  LEFT JOIN organizations o ON o.owner_id = p.id
  WHERE p.id = (event->>'user_id')::uuid;

  claims := event->'claims';
  claims := jsonb_set(claims, '{app_metadata,fs_role}', to_jsonb(profile.role));

  IF profile.org_id IS NOT NULL THEN
    claims := jsonb_set(claims, '{app_metadata,org_id}', to_jsonb(profile.org_id::text));
  END IF;

  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;
```

### 2.3 Next.js Middleware (Route Protection)

```typescript
// middleware.ts
import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs';
import { NextResponse } from 'next/server';

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const supabase = createMiddlewareClient({ req, res });
  const { data: { session } } = await supabase.auth.getSession();

  const path = req.nextUrl.pathname;

  // Admin routes: must have SUPER_ADMIN role
  if (path.startsWith('/admin')) {
    if (!session || session.user.app_metadata.fs_role !== 'SUPER_ADMIN') {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    // Enforce 2FA check
    if (!session.user.app_metadata.two_factor_verified) {
      return NextResponse.redirect(new URL('/auth/2fa', req.url));
    }
  }

  // Hotel routes: must be HOTEL_OWNER or HOTEL_STAFF
  if (path.startsWith('/hotel')) {
    const role = session?.user?.app_metadata?.fs_role;
    if (!role || !['HOTEL_OWNER', 'HOTEL_STAFF'].includes(role)) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
  }

  // Account routes: must be authenticated
  if (path.startsWith('/account')) {
    if (!session) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
  }

  return res;
}
```

---

## 3. Database Security (RLS Policies)

### 3.1 Core Principle

**Never rely on application-layer checks alone.** Every sensitive table has RLS enabled and every operation is gated by a policy. The service-role key (which bypasses RLS) is used **only** in API Routes and Server Actions that run server-side — never exposed to the client.

### 3.2 Client vs Service Client

```typescript
// lib/supabase/client.ts — Browser client (anon key, RLS enforced)
export const createBrowserClient = () =>
  createClientComponentClient<Database>();

// lib/supabase/server.ts — Server client (service-role for trusted operations)
export const createServiceClient = () =>
  createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!, // NEVER expose to browser
    { auth: { persistSession: false } }
  );
```

### 3.3 Key RLS Policies (Summary)

| Table | Policy | Rule |
|---|---|---|
| `profiles` | Self access | `id = auth.uid()` |
| `hotels` | Public read | `is_active AND approved_at IS NOT NULL` |
| `hotels` | Owner manage | `org.owner_id = auth.uid()` |
| `room_types` | Public read via hotel | Same as hotel read |
| `bookings` | Customer own | `customer_id = auth.uid()` |
| `bookings` | Hotel read | `hotel_id IN (owner's hotels)` |
| `bookings` | Staff read | `hotel_id IN (staff's hotels)` |
| `reviews` | Public read | `is_published = true` |
| `reviews` | Author manage | `customer_id = auth.uid()` |
| `notifications` | Self only | `user_id = auth.uid()` |
| `payouts` | Org owner | `org.owner_id = auth.uid()` |
| `hotel_staff` | Hotel owner | Org owner can manage staff |

---

## 4. QR Code Security

### Payload Format
```
{booking_id}:{unix_timestamp_of_checkin}:{hmac_sha256_hex}
```

### HMAC Generation (Server Side)
```typescript
import { createHmac } from 'crypto';

function generateQRPayload(bookingId: string, checkInAt: Date): string {
  const ts = Math.floor(checkInAt.getTime() / 1000);
  const raw = `${bookingId}:${ts}`;
  const sig = createHmac('sha256', process.env.QR_HMAC_SECRET!)
    .update(raw)
    .digest('hex');
  return `${raw}:${sig}`;
}
```

### Verification (Hotel Staff API)
```typescript
function verifyQRPayload(payload: string): boolean {
  const [bookingId, ts, sig] = payload.split(':');
  const expectedSig = createHmac('sha256', process.env.QR_HMAC_SECRET!)
    .update(`${bookingId}:${ts}`)
    .digest('hex');

  // Timing-safe comparison
  const sigBuffer = Buffer.from(sig, 'hex');
  const expectedBuffer = Buffer.from(expectedSig, 'hex');
  if (!timingSafeEqual(sigBuffer, expectedBuffer)) return false;

  // Check expiry: valid from 15 min before to 30 min after check-in
  const checkInTs = parseInt(ts);
  const now = Math.floor(Date.now() / 1000);
  return now >= checkInTs - 900 && now <= checkInTs + 1800;
}
```

---

## 5. Payment Security

### Stripe Webhook Validation
```typescript
// app/api/payments/webhooks/stripe/route.ts
import Stripe from 'stripe';

export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch {
    return new Response('Webhook signature verification failed', { status: 400 });
  }

  // Process event...
}
```

### Idempotency
All booking creation and payment operations use idempotency keys:
```typescript
stripe.paymentIntents.create(params, {
  idempotencyKey: `booking-${bookingId}-${Date.now()}`,
});
```

---

## 6. Secrets Management

### Environment Variables

```bash
# .env.local (NEVER commit)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...          # Safe to expose (RLS enforced)
SUPABASE_SERVICE_ROLE_KEY=eyJ...              # Server-side ONLY

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_... # Safe to expose
STRIPE_SECRET_KEY=sk_live_...                 # Server-side ONLY
STRIPE_WEBHOOK_SECRET=whsec_...               # Server-side ONLY

# QR Code
QR_HMAC_SECRET=<64-char-random-hex>           # Server-side ONLY

# Comms
RESEND_API_KEY=re_...
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...

# Maps
NEXT_PUBLIC_MAPBOX_TOKEN=pk.eyJ...            # Safe (public key, domain-restricted)
```

### Secret Rotation Policy
| Secret | Rotation Frequency |
|---|---|
| QR_HMAC_SECRET | Every 90 days (old valid for 24hr overlap) |
| STRIPE_SECRET_KEY | On team member departure |
| SUPABASE_SERVICE_ROLE_KEY | On team member departure |
| TWILIO_AUTH_TOKEN | Every 6 months |

---

## 7. HTTP Security Headers

```typescript
// next.config.ts
const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https://*.supabase.co https://api.mapbox.com",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com",
      "frame-src https://js.stripe.com",
      "font-src 'self' https://fonts.gstatic.com",
    ].join('; '),
  },
];
```

---

## 8. Data Privacy (GDPR / DPDP)

| Data Category | Retention | Storage |
|---|---|---|
| Booking records | 7 years (tax law) | Supabase PostgreSQL |
| Guest ID documents | 30 days after checkout | Supabase Storage (private) |
| Payment data | Stripe handles; no card data stored | Stripe |
| Profile photos | Until account deletion | Supabase Storage |
| SMS OTP | Not stored; Twilio holds 30 days | Twilio |
| Audit logs | 1 year | Supabase (append-only) |

### Right to Erasure Flow
1. Customer submits deletion request via `/account/delete`
2. Anonymise profile: name → "Deleted User", phone → NULL, avatar → NULL
3. Keep booking records (anonymised) for tax compliance
4. Delete ID documents from Storage immediately
5. Supabase Auth user deleted after 30-day cooldown

---

## 9. Admin 2FA Requirement

All `SUPER_ADMIN` accounts must complete TOTP 2FA before accessing `/admin`:

```typescript
// TOTP setup using: @otpauth/totp or speakeasy
// Stored as encrypted_totp_secret in profiles (AES-256)
// Enforced in middleware (2FA check before admin route access)
```
