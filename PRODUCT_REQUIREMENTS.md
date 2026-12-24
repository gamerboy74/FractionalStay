# PRODUCT_REQUIREMENTS.md — FractionalStay PRD

> Last updated: 2026-10-04 | Version: 1.0.0

---

## 1. Product Vision

**"Book a hotel room like you book a cab — instantly, for exactly the time you need."**

FractionalStay democratises hotel access by allowing guests to book rooms by the hour
rather than the night, unlocking value for both hotels (fill daytime gaps) and guests
(pay only for what they use).

---

## 2. Target Users

### 2.1 Primary Customer Segments

| Segment | Profile | Core Need | Willingness to Pay |
|---|---|---|---|
| **Exam Students** | Age 18–25, travel to city for exams | Study room near centre | Low–Medium |
| **Transit Travellers** | Domestic/intl flyers with long layovers | Sleep/freshen up near airport | Medium–High |
| **Remote Workers** | Professionals needing privacy | Quiet work room without noisy café | Medium |
| **Couples / Day-use** | Local residents | Privacy without overnight commitment | Medium |
| **Business Guests** | Meetings, client calls | Clean professional room for 2–4 hrs | High |

### 2.2 Supply Side

| Segment | Profile | Motivation |
|---|---|---|
| **Boutique Hotels** | 10–50 rooms, occupancy <60% daytime | Revenue from empty rooms |
| **Guest Houses** | Budget properties in exam/transit zones | Incremental revenue |
| **Business Hotels** | 3–5 star, near airports/commercial hubs | Fill daytime corporate demand |

---

## 3. User Stories

### Customer Stories

```
US-C01: As a customer, I can search for available rooms by city, date, start time,
        and duration so that I can find options that fit my schedule.

US-C02: As a customer, I can see the total price before booking (base rate × hours
        + addons - discounts) so that I am not surprised at checkout.

US-C03: As a customer, I can book and pay online in under 3 minutes so that I do
        not need to call the hotel.

US-C04: As a customer, I receive a QR code after booking so I can check in at the
        front desk without printing anything.

US-C05: As a customer, I can cancel my booking up to 1 hour before check-in and
        receive a full refund so I am not penalised for last-minute changes.

US-C06: As a customer, I can see real-time availability so I do not select a slot
        that is already taken.

US-C07: As a customer, I can filter hotels by amenities, distance, and price so
        I find the most relevant option.

US-C08: As a customer, I can view my past and upcoming bookings so I can manage
        my stays.

US-C09: As a customer, I can leave a review after my stay so other guests can
        make informed decisions.

US-C10: As a customer, I can apply a promo code at checkout so I can use
        promotional discounts.
```

### Hotel Owner Stories

```
US-H01: As a hotel owner, I can register my property through a guided wizard so
        I do not need technical knowledge to get listed.

US-H02: As a hotel owner, I can define hourly rates and pricing rules for different
        times of day so I can maximise revenue.

US-H03: As a hotel owner, I can see a real-time Gantt timeline of all room bookings
        for today so my front desk knows which rooms are occupied.

US-H04: As a hotel owner, I can invite receptionists to a limited-access account
        so they can process check-ins without accessing financials.

US-H05: As a hotel owner, I receive instant notifications for new bookings so I
        can prepare the room.

US-H06: As a hotel owner, I can view weekly and monthly revenue reports so I can
        track my earnings.

US-H07: As a hotel owner, I can receive payouts automatically after each booking
        is completed so I do not need to request payments manually.

US-H08: As a hotel owner, I can reply to guest reviews so I can maintain my
        reputation.

US-H09: As a hotel owner, I can block rooms for maintenance so they do not appear
        in search results.

US-H10: As a hotel owner, I can set a minimum booking duration so I do not accept
        unprofitable 1-hour bookings if I prefer 2-hour minimum.
```

### Admin Stories

```
US-A01: As a super admin, I can approve or reject hotel registrations with a reason
        so only legitimate properties are listed.

US-A02: As a super admin, I can view platform-wide GMV, revenue, and occupancy
        so I can track business health.

US-A03: As a super admin, I can override or cancel any booking so I can resolve
        disputes.

US-A04: As a super admin, I can set and change platform commission rates per hotel
        so I can accommodate negotiated deals.

US-A05: As a super admin, I can trigger or view payout history so I can manage
        financial operations.

US-A06: As a super admin, I can ban a customer or hotel so I can enforce platform
        policies.
```

---

## 4. Acceptance Criteria

### AC for US-C01 (Search)
- [ ] Search returns results within 2 seconds
- [ ] Only rooms with `available_rooms_count > 0` for the requested slot are shown
- [ ] Results include at least: hotel name, image, hourly rate, distance, star rating
- [ ] If no results, a helpful empty state is shown with nearby alternatives

### AC for US-C03 (Book in 3 minutes)
- [ ] Entire flow (hotel page → checkout → payment → confirmation) in < 3 minutes for a returning user
- [ ] Payment screen shows Stripe card input, UPI option
- [ ] Loading states shown during payment processing
- [ ] Confirmation page shows QR code within 5 seconds of payment success

### AC for US-C04 (QR Check-in)
- [ ] QR code is HMAC-signed and includes expiry (valid 15 min before to 30 min after check_in_at)
- [ ] Hotel staff app shows room number and guest name after successful scan
- [ ] If QR is expired or tampered, staff sees an error with booking reference for manual override

### AC for US-H03 (Timeline)
- [ ] Timeline updates within 2 seconds of a new booking being confirmed
- [ ] Shows at least 24 hours of the current day
- [ ] Colour coding: available (green), occupied (red), cleaning (amber), blocked (grey)

---

## 5. Feature Prioritisation (MoSCoW)

### Must Have (Phase 1)
- Customer search with location, date, time, duration
- Hotel detail page with live availability
- Hour picker component
- Booking checkout with Stripe payment
- QR code check-in
- Hotel owner onboarding wizard
- Hotel dashboard (timeline + bookings list)
- Super admin approval queue
- Email notifications (confirmation, cancellation)

### Should Have (Phase 2)
- SMS notifications (Twilio)
- Reviews and ratings
- Discount codes
- Hotel staff accounts
- Revenue analytics for hotel owners
- Admin analytics dashboard
- Payout management (Stripe Connect)
- Cancellation and refunds

### Could Have (Phase 3)
- Mobile PWA / React Native app
- Map view with property pins
- Saved favourites / wishlist
- Loyalty / credits system
- Advanced pricing rules (seasonal, day-of-week)
- B2B API for travel platforms
- Multi-language (Hindi, Arabic for expansion)
- ID verification (digital Aadhaar/passport)

### Won't Have (v1)
- Overnight bookings (≥ 12 hours — out of scope by design)
- Room service ordering
- In-app chat between guest and hotel
- Cryptocurrency payments

---

## 6. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | Search API < 800ms p95; checkout < 2s |
| **Availability** | 99.9% uptime (Vercel + Supabase SLA) |
| **Scalability** | Handle 10,000 concurrent search requests |
| **Security** | PCI DSS via Stripe; no card data stored |
| **Privacy** | GDPR-compliant; ID docs auto-deleted 30 days post-checkout |
| **Accessibility** | WCAG 2.1 AA for all customer-facing pages |
| **Mobile** | Responsive; PWA-ready (add to home screen) |
| **SEO** | All public pages: title, meta description, OG tags, structured data |

---

## 7. Success Metrics (KPIs)

| Metric | Definition | Target (6 months) |
|---|---|---|
| GMV | Gross booking value through platform | ₹1 Cr/month |
| Booking conversion rate | (Bookings / Search sessions) | > 8% |
| Time to book | Search → Payment complete | < 3 minutes |
| Avg booking lead time | How far in advance bookings are made | < 2 hours |
| Hotel activation rate | % approved hotels that get ≥1 booking | > 70% |
| Review submission rate | % completed bookings with review | > 30% |
| Repeat customer rate | % customers who book again in 90 days | > 25% |
| Dispute rate | Bookings with formal dispute | < 1% |

---

## 8. Out of Scope (v1 Hard Constraints)

- **No overnight bookings**: Max duration 12 hours. Any booking crossing midnight is unsupported.
- **No multi-room bookings**: One room type per transaction. Group bookings are v3.
- **No channel manager integration**: No sync with Booking.com/Expedia for v1.
- **India-only**: INR currency, Stripe India, Aadhaar support. Global in v3.
