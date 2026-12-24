# 🏨 FractionalStay

> **Hourly hotel booking platform** — book rooms for 1 hour, 3 hours, or a half-day.
> Built for students near exam centres, transit travellers, day-use guests, and remote workers.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green?logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)

---

## 📚 Documentation Index

| Document | Description |
|---|---|
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | System architecture, component diagram, deployment |
| [`SYSTEM_DESIGN.md`](./SYSTEM_DESIGN.md) | Deep-dive: concurrency, caching, real-time, scale |
| [`DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) | Full PostgreSQL schema + RLS policies |
| [`API_DESIGN.md`](./API_DESIGN.md) | All API routes, request/response contracts |
| [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) | Design tokens, glassmorphism specs, component library |
| [`PRODUCT_REQUIREMENTS.md`](./PRODUCT_REQUIREMENTS.md) | PRD with user stories, acceptance criteria, roadmap |
| [`SECURITY.md`](./SECURITY.md) | Auth flows, RLS, threat model, secrets management |
| [`IMPLEMENTATION_GUIDE.md`](./IMPLEMENTATION_GUIDE.md) | Dev setup, phase plan, coding conventions |

---

## 🗂️ What Is FractionalStay?

FractionalStay is a **three-sided marketplace**:

```
  Hotel Owners  →  List rooms with hourly pricing
  Customers     →  Search, book, pay in minutes
  Super Admins  →  Approve hotels, manage platform, collect commission
```

### Key Differentiators
- ⏱️ **Granular time slots** — Book from 1–12 hours, custom start time
- 🗺️ **Purpose-aware search** — Filter by "near exam centre", "airport", "business district"
- 📱 **Mobile-first** — QR code check-in, SMS/push notifications
- 💎 **Premium UI** — Dark glassmorphism, Framer Motion, real-time availability

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 15** (App Router + Server Components) |
| Language | **TypeScript 5** |
| Database | **Supabase** (PostgreSQL + Realtime + Auth) |
| Styling | **Tailwind CSS v4** |
| Animation | **Framer Motion** |
| Server State | **TanStack Query v5** |
| Client State | **Zustand v5** |
| Payments | **Stripe** (Connect for payouts) |
| Maps | **Mapbox GL JS** |
| Email | **Resend** |
| SMS / OTP | **Twilio** |
| Deployment | **Vercel** |

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Set up environment variables
cp .env.example .env.local

# 3. Push database schema
pnpm supabase db push

# 4. Seed local data
pnpm supabase db seed

# 5. Run dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🗺️ User Portals

| Role | Portal | Access |
|---|---|---|
| `SUPER_ADMIN` | `/admin` | Full platform control |
| `HOTEL_OWNER` | `/hotel/dashboard` | Own properties + staff |
| `HOTEL_STAFF` | `/hotel/dashboard` | Own hotel, read-heavy |
| `CUSTOMER` | `/` | Browse + book |

---

## 📁 Top-Level Structure

```
fractional-stay/
├── app/              # Next.js App Router (4 portals)
├── components/       # Reusable UI components
├── lib/              # Supabase, Stripe, utilities
├── stores/           # Zustand stores
├── types/            # TypeScript types
└── supabase/         # Migrations + seed
```

See [`IMPLEMENTATION_GUIDE.md`](./IMPLEMENTATION_GUIDE.md) for full structure.

---

## 📄 License

MIT © FractionalStay
