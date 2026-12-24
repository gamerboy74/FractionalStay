# DESIGN_SYSTEM.md — FractionalStay UI/UX Design System

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Design Philosophy

**"Frosted glass meets cinematic depth"**

Every surface feels like it floats above a living, breathing background.
The interface is:
- **Dark-first**: All components designed for dark mode (light mode is optional v2)
- **Depth-driven**: Layers communicate hierarchy through blur and opacity
- **Motion-aware**: Interactions have weight — nothing snaps, everything transitions
- **Accessible**: High contrast text despite glassmorphism backgrounds

---

## 2. Color Palette

### CSS Custom Properties (`:root`)

```css
:root {
  /* === BACKGROUNDS === */
  --bg-base:            #050810;   /* Page canvas */
  --bg-surface:         rgba(255, 255, 255, 0.05);  /* Glass card fill */
  --bg-surface-hover:   rgba(255, 255, 255, 0.08);
  --bg-surface-active:  rgba(255, 255, 255, 0.10);
  --bg-overlay:         rgba(5, 8, 16, 0.80);       /* Modal backdrop */

  /* === BORDERS === */
  --border-glass:       rgba(255, 255, 255, 0.12);
  --border-glass-hover: rgba(255, 255, 255, 0.20);
  --border-accent:      rgba(124, 58, 237, 0.50);   /* violet focus ring */

  /* === ACCENT COLORS === */
  --accent-primary:     #7C3AED;   /* Violet — Primary CTAs */
  --accent-primary-hover: #6D28D9;
  --accent-primary-glow: rgba(124, 58, 237, 0.35);
  --accent-secondary:   #06B6D4;   /* Cyan — Secondary / info */
  --accent-secondary-glow: rgba(6, 182, 212, 0.25);

  /* === SEMANTIC COLORS === */
  --color-success:      #10B981;   /* Available / confirmed */
  --color-success-bg:   rgba(16, 185, 129, 0.15);
  --color-warning:      #F59E0B;   /* Cleaning / pending */
  --color-warning-bg:   rgba(245, 158, 11, 0.15);
  --color-danger:       #EF4444;   /* Occupied / error / cancelled */
  --color-danger-bg:    rgba(239, 68, 68, 0.15);
  --color-info:         #3B82F6;   /* Info / checked-in */
  --color-info-bg:      rgba(59, 130, 246, 0.15);

  /* === TYPOGRAPHY === */
  --text-primary:       #F8FAFC;
  --text-secondary:     rgba(248, 250, 252, 0.70);
  --text-muted:         rgba(248, 250, 252, 0.45);
  --text-disabled:      rgba(248, 250, 252, 0.25);

  /* === GRADIENTS === */
  --gradient-primary:   linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%);
  --gradient-card:      linear-gradient(145deg, rgba(124,58,237,0.15) 0%, rgba(6,182,212,0.05) 100%);
  --gradient-hero:      radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.3) 0%, transparent 60%);

  /* === SHADOWS === */
  --shadow-glass:       0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255,255,255,0.1);
  --shadow-glow-violet: 0 0 40px rgba(124, 58, 237, 0.3), 0 0 80px rgba(124, 58, 237, 0.1);
  --shadow-glow-cyan:   0 0 40px rgba(6, 182, 212, 0.3), 0 0 80px rgba(6, 182, 212, 0.1);
  --shadow-card-hover:  0 16px 48px rgba(0, 0, 0, 0.5), 0 0 20px rgba(124, 58, 237, 0.15);

  /* === SPACING (8-pt grid) === */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;

  /* === BORDER RADIUS === */
  --radius-sm:   8px;
  --radius-md:   12px;
  --radius-lg:   20px;
  --radius-xl:   28px;
  --radius-full: 9999px;

  /* === BLUR === */
  --blur-glass:  blur(20px) saturate(180%);
  --blur-heavy:  blur(40px) saturate(200%);

  /* === TRANSITIONS === */
  --transition-fast:   150ms cubic-bezier(0.4, 0, 0.2, 1);
  --transition-normal: 250ms cubic-bezier(0.4, 0, 0.2, 1);
  --transition-slow:   400ms cubic-bezier(0.4, 0, 0.2, 1);
  --transition-spring: 500ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
```

---

## 3. Typography

### Font Stack
```css
/* Import in layout.tsx via next/font/google */
--font-heading: 'Cal Sans', 'Inter', system-ui, sans-serif;
--font-body:    'Inter', system-ui, sans-serif;
--font-mono:    'JetBrains Mono', 'Fira Code', monospace;
```

### Type Scale
```css
.text-xs    { font-size: 0.75rem;  line-height: 1rem;    }  /* 12px */
.text-sm    { font-size: 0.875rem; line-height: 1.25rem; }  /* 14px */
.text-base  { font-size: 1rem;     line-height: 1.5rem;  }  /* 16px */
.text-lg    { font-size: 1.125rem; line-height: 1.75rem; }  /* 18px */
.text-xl    { font-size: 1.25rem;  line-height: 1.75rem; }  /* 20px */
.text-2xl   { font-size: 1.5rem;   line-height: 2rem;    }  /* 24px */
.text-3xl   { font-size: 1.875rem; line-height: 2.25rem; }  /* 30px */
.text-4xl   { font-size: 2.25rem;  line-height: 2.5rem;  }  /* 36px */
.text-5xl   { font-size: 3rem;     line-height: 1.2;     }  /* 48px */
.text-hero  { font-size: 4.5rem;   line-height: 1.1;     }  /* 72px */
```

---

## 4. Core Component Specs

### 4.1 Glass Card

```css
.glass-card {
  background: var(--bg-surface);
  backdrop-filter: var(--blur-glass);
  -webkit-backdrop-filter: var(--blur-glass);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-glass);
  transition: all var(--transition-normal);
}

.glass-card:hover {
  background: var(--bg-surface-hover);
  border-color: var(--border-glass-hover);
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-2px);
}
```

**Tailwind equivalent:**
```
bg-white/5 backdrop-blur-xl backdrop-saturate-180
border border-white/12 rounded-2xl
shadow-[0_8px_32px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.1)]
hover:bg-white/8 hover:-translate-y-0.5 transition-all duration-250
```

---

### 4.2 Primary Button

```css
.btn-primary {
  background: var(--gradient-primary);
  color: white;
  font-weight: 600;
  padding: 12px 24px;
  border-radius: var(--radius-full);
  border: none;
  cursor: pointer;
  transition: all var(--transition-normal);
  box-shadow: var(--shadow-glow-violet);
  letter-spacing: 0.01em;
}

.btn-primary:hover {
  transform: scale(1.03);
  box-shadow: 0 0 60px rgba(124, 58, 237, 0.5), 0 0 100px rgba(124, 58, 237, 0.2);
}

.btn-primary:active {
  transform: scale(0.98);
}
```

---

### 4.3 Glass Input

```css
.glass-input {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  padding: 12px 16px;
  font-size: 0.9375rem;
  transition: all var(--transition-fast);
  outline: none;
  width: 100%;
}

.glass-input:focus {
  background: rgba(255, 255, 255, 0.08);
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px var(--accent-primary-glow);
}

.glass-input::placeholder {
  color: var(--text-muted);
}
```

---

### 4.4 Status Badge

```css
/* Room availability status badges */
.badge-available  { background: var(--color-success-bg); color: var(--color-success); }
.badge-occupied   { background: var(--color-danger-bg);  color: var(--color-danger);  }
.badge-cleaning   { background: var(--color-warning-bg); color: var(--color-warning); }
.badge-confirmed  { background: var(--color-info-bg);    color: var(--color-info);    }

.badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: var(--radius-full);
  letter-spacing: 0.03em;
  text-transform: uppercase;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
```

---

### 4.5 Hour Picker (Signature Component)

The most important UI component. Horizontal timeline + drag-to-select.

```
┌─────────────────────────────────────────────────────────────┐
│  Select your hours                                          │
│                                                             │
│  [06] [07] [08] [09] [10] [11] [12] [13] [14] [15] [16]    │
│            ████████████████████                              │
│            10:00 AM ──────────▶ 2:00 PM  (4 hours)         │
│                                                             │
│  Duration chips:  [1h]  [2h]  [3h]  [4h]  [6h]  [8h]      │
│                                                             │
│  Total: ₹1,200  (₹300/hr × 4 hrs)                          │
└─────────────────────────────────────────────────────────────┘
```

**Implementation notes:**
- Use `@dnd-kit/core` or a custom pointer-event handler for drag
- Snap to 30-minute intervals
- Animate selection expansion with Framer Motion `layout` prop
- Color the selected range with `--gradient-primary` at 60% opacity

---

## 5. Page-Specific Design Specs

### 5.1 Landing Page

```
┌─────────────────────────────────────────────────────┐
│  NAVBAR: Logo | Cities ▾ | How it works | Sign In   │
│  (glass navbar, stuck to top, blur on scroll)        │
├─────────────────────────────────────────────────────┤
│                                                     │
│  HERO (100vh):                                      │
│  Background: dark gradient + animated orbs (CSS)    │
│                                                     │
│  Headline: "Your room, your hours."                 │
│  Sub: "Book premium hotel rooms for 1–12 hours."    │
│                                                     │
│  ┌──────────────────────────────────────────┐       │
│  │   SEARCH WIDGET (glass card)             │       │
│  │   📍 City   📅 Date   ⏰ Time   ⏱ Hours  │       │
│  │                  [Search Rooms →]        │       │
│  └──────────────────────────────────────────┘       │
│                                                     │
├─────────────────────────────────────────────────────┤
│  CATEGORY CHIPS: 🎓 Exam Stay · ✈️ Layover ·         │
│                  💼 Work Session · 🧘 Day-use        │
├─────────────────────────────────────────────────────┤
│  FEATURED HOTELS: Horizontal scroll, 3D tilt cards  │
├─────────────────────────────────────────────────────┤
│  HOW IT WORKS: 3-step animated explainer            │
│  [Search] → [Book & Pay] → [Walk In with QR]        │
├─────────────────────────────────────────────────────┤
│  CITY SPOTLIGHTS: Grid of city cards                │
└─────────────────────────────────────────────────────┘
```

### 5.2 Hotel Detail Page

```
┌─────────────────────────────────────────────────────┐
│  Image Gallery (swipeable hero, 5+ photos)          │
├─────────────────────────────────────────────────────┤
│  ┌──────────────────────┐  ┌──────────────────────┐ │
│  │  Hotel Info          │  │  BOOKING WIDGET      │ │
│  │  ★★★★ · 4.8 (142)   │  │  (glass card, sticky)│ │
│  │  Mumbai Central      │  │                      │ │
│  │  Amenity badges...   │  │  [Hour Picker]       │ │
│  │                      │  │  From ₹300/hr        │ │
│  │  Room Types:         │  │                      │ │
│  │  ┌────────────────┐  │  │  [Book Now]          │ │
│  │  │ Deluxe AC ₹300│  │  └──────────────────────┘ │
│  │  │ ● ● ● avail.  │  │                           │
│  │  └────────────────┘  │                           │
│  │  ┌────────────────┐  │                           │
│  │  │ Standard  ₹200│  │                           │
│  │  └────────────────┘  │                           │
│  │                      │                           │
│  │  Availability bar:   │                           │
│  │  [06][07][08]■■■■[12][13]■[14][15][16][17][18] │ │
│  │  ■ = occupied  □ = free                         │ │
│  │                      │                           │
│  │  Reviews...          │                           │
│  │  Map embed           │                           │
│  └──────────────────────┘                           │
└─────────────────────────────────────────────────────┘
```

### 5.3 Booking Confirmation Page

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│           ✅  (Framer Motion checkmark animation)   │
│                                                     │
│       Booking Confirmed!                            │
│       FS-1004-B7K2                                  │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │  The Grand Suite, Mumbai         QR CODE    │   │
│  │  10:00 AM → 2:00 PM · 4 hours              │   │
│  │  ₹1,200 paid                                │   │
│  │                                             │   │
│  │  Show this QR at the front desk             │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  [Add to Calendar]  [Share]  [View My Bookings]    │
│                                                     │
└─────────────────────────────────────────────────────┘
```

---

## 6. Animation Catalogue

| Animation | Component | Duration | Easing |
|---|---|---|---|
| Page enter | All pages | 300ms | `easeOut` |
| Card hover lift | Hotel cards | 200ms | `easeInOut` |
| Button press spring | All buttons | 150ms | `spring { stiffness: 400 }` |
| Booking confirmation | Checkmark | 600ms | Custom path animation |
| Hour picker drag | Slider | Real-time | None (direct) |
| Skeleton shimmer | Loading states | 1500ms | Linear infinite |
| Modal enter | Modals | 250ms | `easeOut` |
| Toast slide | Notifications | 350ms | `spring` |
| Orb pulse | Hero background | 8000ms | `easeInOut` infinite |

### Framer Motion Variants (reusable)

```typescript
// lib/motion.ts
export const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

export const staggerChildren = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.3, ease: [0.34, 1.56, 0.64, 1] } },
};

export const slideRight = {
  hidden: { opacity: 0, x: -30 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};
```

---

## 7. Responsive Breakpoints

```
xs:  0px    — Mobile portrait
sm:  640px  — Mobile landscape / small tablet
md:  768px  — Tablet
lg:  1024px — Desktop
xl:  1280px — Wide desktop
2xl: 1536px — Ultra-wide
```

### Mobile Adaptation Rules
- Search widget: full-width stacked layout on `xs/sm`
- Hotel cards: single column on `xs`, two columns on `sm`
- Booking widget: bottom sheet (fixed) on mobile, sticky sidebar on `lg+`
- Admin dashboard: sidebar collapses to hamburger on `md` and below
- Hour picker: swipe-based on mobile, drag on desktop

---

## 8. Icon System

Use **Lucide React** as the primary icon library (consistent stroke style, treeshakable).

```typescript
import { Search, MapPin, Clock, Star, Calendar, QrCode } from 'lucide-react';
// All icons: size=16/20/24, strokeWidth=1.5
```

Custom icons (SVG, inlined):
- FractionalStay logo mark
- Hour-glass / fractional clock for branding
- Category icons (exam, plane, briefcase, yoga)

---

## 9. Tailwind v4 Config Additions

```css
/* app/globals.css */
@import "tailwindcss";

@theme {
  --color-brand-violet: #7C3AED;
  --color-brand-cyan:   #06B6D4;
  --color-bg-base:      #050810;

  --font-family-display: 'Cal Sans', 'Inter', sans-serif;
  --font-family-body:    'Inter', sans-serif;
  --font-family-mono:    'JetBrains Mono', monospace;

  --backdrop-blur-glass: blur(20px) saturate(180%);

  --animate-shimmer: shimmer 1.5s linear infinite;
  --animate-orb-pulse: orb-pulse 8s ease-in-out infinite;
}

@keyframes shimmer {
  from { background-position: -200% 0; }
  to   { background-position:  200% 0; }
}

@keyframes orb-pulse {
  0%, 100% { transform: scale(1) translate(0, 0); opacity: 0.3; }
  50%       { transform: scale(1.15) translate(20px, -20px); opacity: 0.5; }
}
```
