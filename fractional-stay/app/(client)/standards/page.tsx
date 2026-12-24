"use client";

import Link from "next/link";
import {
  TrendingUp,
  QrCode,
  ShieldCheck,
  Sparkles,
  DollarSign,
  Cpu,
  CheckCircle2,
  ArrowRight,
  Building2,
  CalendarCheck,
} from "lucide-react";

export default function HostStandardsPage() {
  const HIGHLIGHTS = [
    {
      icon: TrendingUp,
      title: "Unlock 40%–70% Extra Daytime RevPAR",
      desc: "Traditional hotels sit idle between 9 AM and 6 PM. FractionalStay monetizes these daylight hours for transit travelers and remote professionals without cannibalizing your lucrative overnight inventory.",
      stats: "+₹2,40,000 / mo",
      statsLabel: "Avg. extra net profit per 10 suites",
    },
    {
      icon: Cpu,
      title: "Contactless IoT Turnstile & Lock Integration",
      desc: "Our low-latency IoT gateway connects to your existing lobby speed-gates, turnstiles, and electronic RFID door locks. Guests scan their dynamic QR code to self-serve entry in under 800ms.",
      stats: "48 Hours",
      statsLabel: "Fast plug-and-play hardware deployment",
    },
    {
      icon: Sparkles,
      title: "Automated 30-Min Housekeeping Engine",
      desc: "Our PMS sync automatically blocks 30 minutes between bookings for your housekeeping crew. Rooms are only toggled back to 'Available' once your Housekeeping Lead digitally signs off.",
      stats: "100% Zero-Overlap",
      statsLabel: "Proprietary buffer scheduling protection",
    },
    {
      icon: DollarSign,
      title: "T+1 Daily Automated Payouts",
      desc: "No 30-day corporate payment cycles. Every completed hourly stay is settled into your registered business bank account on the next business morning via direct automated NEFT/IMPS.",
      stats: "T+1 Daily",
      statsLabel: "Direct bank settlement at midnight",
    },
  ];

  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-5xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Hero Header */}
      <div className="max-w-3xl mb-16">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-3">
          <Building2 size={14} className="text-fs-primary" />
          <span>FractionalStay Partner Network</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-fs-ink tracking-tight mb-4 leading-tight">
          Hotel Partner Standards & Hardware Integration.
        </h1>
        <p className="text-xs sm:text-sm text-fs-muted font-medium leading-relaxed max-w-2xl">
          Transform empty daytime room inventory into dependable, automated recurring yield with turnstile QR hardware and zero front-desk overhead.
        </p>

        <div className="flex items-center gap-3 pt-4">
          <Link
            href="/register?role=hotel_owner"
            className="px-6 py-3 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold shadow-md transition-colors inline-flex items-center gap-2"
          >
            <span>List Your Hotel</span>
            <ArrowRight size={14} />
          </Link>
          <Link
            href="/login"
            className="px-5 py-3 rounded-full bg-white hover:bg-neutral-100 border border-neutral-300 text-black text-xs font-bold transition-colors"
          >
            Partner Login
          </Link>
        </div>
      </div>

      {/* Highlights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
        {HIGHLIGHTS.map((h, i) => {
          const Icon = h.icon;
          return (
            <div
              key={i}
              className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-7 shadow-sm hover:border-black transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center text-black mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="text-lg font-black text-fs-ink mb-2">{h.title}</h3>
                <p className="text-xs text-fs-muted font-medium leading-relaxed mb-6">
                  {h.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-fs-border-subtle flex items-baseline justify-between">
                <div>
                  <span className="text-xl font-black text-fs-ink block">{h.stats}</span>
                  <span className="text-[11px] text-fs-muted font-medium">{h.statsLabel}</span>
                </div>
                <CheckCircle2 size={16} className="text-fs-success" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Hardware & Turnstile Architecture */}
      <div className="bg-white border border-fs-border rounded-3xl p-6 sm:p-8 shadow-sm mb-16">
        <div className="max-w-2xl mb-6">
          <span className="text-[10px] font-black uppercase tracking-wider text-fs-muted block mb-1">
            Technical Architecture
          </span>
          <h3 className="text-xl font-black text-fs-ink">Turnstile QR Scanner Hardware Specifications</h3>
          <p className="text-xs text-fs-muted font-medium mt-1">
            Compatible with all standard glass flap barriers, tripod turnstiles, and door lock relays.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border-subtle space-y-1.5">
            <span className="font-extrabold text-fs-ink block text-sm">Optical Engine</span>
            <p className="text-fs-muted">
              High-speed 2D barcode imager supporting phone screen brightness from 10% to 100%. Reads in &lt; 200ms.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border-subtle space-y-1.5">
            <span className="font-extrabold text-fs-ink block text-sm">Offline Redundancy</span>
            <p className="text-fs-muted">
              Caches local cryptographic stay tokens. Operates seamlessly even during internet and network interruptions.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border-subtle space-y-1.5">
            <span className="font-extrabold text-fs-ink block text-sm">Relay Outputs</span>
            <p className="text-neutral-600">
              NO/NC dry contact relays triggering access barrier flaps, maglocks, or elevator dispatch controllers.
            </p>
          </div>
        </div>
      </div>

      {/* Host Protection Guarantee */}
      <div className="bg-neutral-900 text-white p-6 sm:p-9 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            <ShieldCheck size={14} /> ₹5,00,000 Host Damage Shield
          </div>
          <h3 className="text-xl font-black tracking-tight">Your property is 100% protected.</h3>
          <p className="text-xs text-neutral-400 font-medium max-w-md">
            Every booking is covered by our comprehensive property guarantee. Plus, strict DigiLocker identity KYC ensures only respectful, verified professionals stay with you.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/register?role=hotel_owner"
            className="px-6 py-3 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-black transition-colors shadow-md inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Partner With Us</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
