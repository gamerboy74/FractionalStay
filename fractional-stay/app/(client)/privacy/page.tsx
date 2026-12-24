"use client";

import Link from "next/link";
import { Lock, ShieldCheck, EyeOff, Database, CheckCircle2 } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Header */}
      <div className="max-w-2xl mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-surface border border-fs-border text-xs font-bold text-fs-ink mb-3">
          <Lock size={14} className="text-fs-primary" />
          <span>Privacy & DPDP Act 2023 Compliance</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-fs-ink tracking-tight mb-2">
          Privacy Policy.
        </h1>
        <p className="text-xs text-fs-muted font-medium">
          Last updated: October 2026 · Committed to absolute transparency and data minimization.
        </p>
      </div>

      <div className="bg-white border border-fs-border rounded-3xl p-5 sm:p-10 shadow-sm space-y-6 sm:space-y-8 text-xs sm:text-sm text-fs-ink-secondary leading-relaxed font-medium">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">1. Our Core Privacy Philosophy</h2>
          <p>
            At FractionalStay, privacy is a fundamental architecture requirement, not an afterthought. We operate under strict data minimization principles: we collect only what is strictly necessary to issue your transient digital keycard pass and satisfy statutory hospitality registration requirements in India.
          </p>
          <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-fs-ink">
              <CheckCircle2 size={14} className="text-fs-success" />
              <span>Zero Biometric Storage</span>
            </div>
            <p className="text-fs-muted">
              We never collect, process, or store facial recognition, fingerprints, or biometric scans. Access is managed solely through encrypted dynamic QR codes.
            </p>
          </div>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">2. Information We Collect</h2>
          <p>When you book an hourly stay or register as a host, we collect:</p>
          <ul className="list-disc pl-5 space-y-1.5 text-fs-muted">
            <li><strong>Contact details:</strong> Full name, verified mobile phone number, and email address.</li>
            <li><strong>Statutory Identity Proof:</strong> Government-issued ID details verified securely via DigiLocker tokenization to comply with the Indian Registration of Foreigners Act and local Hotel Guest Registry laws.</li>
            <li><strong>Transaction information:</strong> UPI ID reference or masked card digits processed through RBI-authorized payment aggregators. We never store full card numbers or CVVs.</li>
            <li><strong>Stay Telemetry:</strong> Check-in and check-out timestamps recorded at the hotel turnstile to ensure buffer adherence.</li>
          </ul>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">3. Ephemeral Digital Key Tokens</h2>
          <p>
            Digital QR keycards generated for hotel turnstiles and smart suite locks are ephemeral. The cryptographic signing key activates 15 minutes before your check-in slot and permanently invalidates upon checkout. Once invalidated, the token cannot be regenerated or reused.
          </p>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">4. Data Sharing & Zero Advertising Sale</h2>
          <p>
            We <strong>never sell, lease, or monetize</strong> your personal data with third-party advertisers or data brokers.
          </p>
          <p>
            Data is shared only with:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-fs-muted">
            <li><strong>Your Reserved Hotel Host:</strong> Exclusively for the purpose of verifying guest identity and maintaining the statutory guest register.</li>
            <li><strong>Payment Gateways:</strong> For processing instant refunds and authorization.</li>
            <li><strong>Law Enforcement:</strong> Only when strictly mandated by valid subpoena or legal order under Indian law.</li>
          </ul>
        </section>

        <hr className="border-fs-border-subtle" />

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-fs-ink">5. Your Data Rights & Deletion</h2>
          <p>
            Under the Digital Personal Data Protection (DPDP) Act 2023, you have the right to inspect, correct, and request the permanent deletion of your account and personal records. You can initiate a data wipe request by emailing <a href="mailto:privacy@fractionalstay.com" className="text-fs-primary font-bold underline">privacy@fractionalstay.com</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
