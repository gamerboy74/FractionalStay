"use client";

import Link from "next/link";
import { FileText, Shield, AlertTriangle, Scale, Clock } from "lucide-react";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Header */}
      <div className="max-w-2xl mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-surface border border-fs-border text-xs font-bold text-fs-ink mb-3">
          <FileText size={14} className="text-fs-primary" />
          <span>Legal Agreement</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-fs-ink tracking-tight mb-2">
          Terms of Service.
        </h1>
        <p className="text-xs text-fs-muted font-medium">
          Last updated: October 2026 · Governing all hourly reservations, passes, and partner hotel listings.
        </p>
      </div>

      <div className="bg-white border border-fs-border rounded-3xl p-5 sm:p-10 shadow-sm space-y-6 sm:space-y-8 text-xs sm:text-sm text-fs-ink-secondary leading-relaxed font-medium">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">1. Acceptance of Terms & Eligibility</h2>
          <p>
            By accessing FractionalStay (website, mobile application, or turnstile hardware scanners), you confirm that you are at least 18 years of age and hold a legally valid government-issued photo identification proof (Aadhaar Card, Passport, Voter ID, or Driving License).
          </p>
          <p>
            All guests checking into hourly suites must present or digitally link their verified identity via DigiLocker. FractionalStay and partner hotel staff reserve the absolute right to refuse access to any unverified individuals.
          </p>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">2. Fractional Occupancy Nature (Non-Tenancy)</h2>
          <p>
            Reservations made on FractionalStay are granted strictly as a limited, transient license for daytime rest, focus work, or transit layover for the explicit hourly duration purchased.
          </p>
          <p>
            Nothing in this agreement shall be construed as creating a tenancy, landlord-tenant relationship, or permanent right of possession. The hotel partner retains the right to re-enter the suite upon expiration of the reserved hourly window.
          </p>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">3. Check-in, Checkout & Grace Periods</h2>
          <p>
            <strong>Early Arrival:</strong> Guests may scan into turnstiles up to 15 minutes before their scheduled check-in slot without additional charge, provided the room has cleared its mandatory UV sanitization.
          </p>
          <p>
            <strong>Departure & Overstay Discipline:</strong> To protect the 30-minute UV-C sanitization buffer of subsequent guests, check-out must occur strictly at or before the designated departure time. A 10-minute departure grace period is permitted.
          </p>
          <p>
            Unauthorized overstays exceeding 15 minutes past the grace period will automatically be billed at the standard hourly rate plus a buffer disruption fee of ₹500.
          </p>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">4. Cancellation & Refund Policy</h2>
          <p>
            Cancellations initiated at least 60 minutes prior to scheduled check-in receive a 100% full refund of all amounts paid. Cancellations within 60 minutes are subject to a retention fee of the first hour&apos;s base rate. Full details can be reviewed on our dedicated <Link href="/cancellation" className="text-fs-primary font-bold underline">Cancellation Policy</Link> page.
          </p>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">5. Prohibited Conduct</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-fs-muted">
            <li>Smoking or vaping inside non-smoking suites (₹3,000 deep-cleaning penalty).</li>
            <li>Parties, commercial video shoots, or gatherings exceeding room capacity.</li>
            <li>Possession of contraband, narcotics, or unlawful items as defined under Indian law.</li>
            <li>Subletting, transferring, or selling digital QR turnstile passes to third parties.</li>
          </ul>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 6 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">6. Governing Law & Dispute Jurisdiction</h2>
          <p>
            These terms are governed by the laws of India. Any legal dispute, arbitration, or statutory claim arising out of your booking shall be subject to the exclusive jurisdiction of the competent courts in Bengaluru, Karnataka.
          </p>
        </section>
      </div>
    </div>
  );
}
