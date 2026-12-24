"use client";

import Link from "next/link";
import {
  ShieldCheck,
  Sparkles,
  QrCode,
  UserCheck,
  Eye,
  CheckCircle2,
  Lock,
  ArrowRight,
  Headphones,
} from "lucide-react";

export default function SafetyStandardsPage() {
  const PILLARS = [
    {
      icon: QrCode,
      title: "1. Zero-Contact Digital QR Turnstiles",
      tag: "Hardware Security",
      desc: "No plastic keycards touched by dozens of people. Every guest receives an encrypted dynamic QR code on their smartphone that activates 15 minutes before check-in and automatically revokes at checkout.",
      details: [
        "Encrypted rolling cryptographic keys",
        "Direct elevator & room door integration",
        "Auto-expiration prevents unauthorized entry",
      ],
    },
    {
      icon: Sparkles,
      title: "2. Mandatory 30-Minute UV-C Sanitization Buffer",
      tag: "Hygiene Protocol",
      desc: "Our booking algorithm enforces an unbookable 30-minute window between any two guests. During this window, professional housekeeping replaces all linens and runs hospital-grade UV-C disinfection cycles.",
      details: [
        "100% fresh linen and towel replacement",
        "High-touch surface sanitization (remotes, handles, switches)",
        "Certified Housekeeping Lead checklist audit before room release",
      ],
    },
    {
      icon: UserCheck,
      title: "3. Government-Verified DigiLocker KYC",
      tag: "Guest Trust",
      desc: "All guests complete instant Aadhaar / Passport verification via DigiLocker. This eliminates anonymous walk-ins, guarantees genuine traveler identity, and ensures peace of mind for both hosts and fellow travelers.",
      details: [
        "Statutory compliance with Indian Hospitality Acts",
        "Zero biometric data stored on our servers",
        "Encrypted government identity records",
      ],
    },
    {
      icon: Eye,
      title: "4. Verified & Audited Hotel Premises",
      tag: "Property Standards",
      desc: "We partner exclusively with licensed 3-star, 4-star, and boutique hotels with 24/7 front desk security, secure elevators, and continuous CCTV coverage across all corridors and public lobbies.",
      details: [
        "Zero unvetted private residences or unregistered rooms",
        "Dedicated on-site security guards 24/7",
        "Quarterly safety and cleanliness mystery audits",
      ],
    },
  ];

  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-5xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Hero Header */}
      <div className="text-center max-w-2xl mx-auto mb-16">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-surface border border-fs-border text-xs font-bold text-fs-ink mb-3">
          <ShieldCheck size={14} className="text-fs-success" />
          <span>The FractionalStay Safety Standard</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-fs-ink tracking-tight mb-4 leading-tight">
          Your Safety & Comfort, Built into Every Hour.
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 font-medium leading-relaxed">
          From medical-grade UV-C sterilization between hourly guests to contactless biometric-free QR entry, discover why thousands of solo women, corporate executives, and transit travelers trust FractionalStay.
        </p>
      </div>

      {/* 4 Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
        {PILLARS.map((p, i) => {
          const Icon = p.icon;
          return (
            <div
              key={i}
              className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-7 shadow-sm hover:border-black transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center text-black">
                    <Icon size={20} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                    {p.tag}
                  </span>
                </div>

                <h3 className="text-lg font-black text-fs-ink mb-2">{p.title}</h3>
                <p className="text-xs text-neutral-600 font-medium leading-relaxed mb-4">
                  {p.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-neutral-100 space-y-2">
                {p.details.map((d, di) => (
                  <div key={di} className="flex items-center gap-2 text-xs font-semibold text-neutral-800">
                    <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0" />
                    <span>{d}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparison: FractionalStay vs Conventional Day Walk-ins */}
      <div className="bg-white border border-fs-border rounded-3xl p-5 sm:p-8 shadow-sm mb-16 overflow-hidden">
        <h3 className="text-lg font-black text-fs-ink mb-2">How We Compare to Traditional Walk-ins</h3>
        <p className="text-xs text-neutral-500 mb-6 font-medium">
          Why certified hourly fractional stays deliver a superior hygiene and privacy standard.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500">
                <th className="pb-3 font-bold">Safety Feature</th>
                <th className="pb-3 font-bold text-black">FractionalStay Certified</th>
                <th className="pb-3 font-bold text-neutral-400">Generic Day Hotel Walk-ins</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-neutral-700 font-medium">
              <tr>
                <td className="py-3.5 font-bold text-black">Turnaround Gap</td>
                <td className="py-3.5 text-emerald-700 font-bold">Mandatory 30-min UV buffer</td>
                <td className="py-3.5 text-neutral-400">Immediate reuse / no guaranteed buffer</td>
              </tr>
              <tr>
                <td className="py-3.5 font-bold text-black">Door & Gate Access</td>
                <td className="py-3.5 text-emerald-700 font-bold">Encrypted single-stay QR token</td>
                <td className="py-3.5 text-neutral-400">Shared plastic physical card</td>
              </tr>
              <tr>
                <td className="py-3.5 font-bold text-black">Guest Verification</td>
                <td className="py-3.5 text-emerald-700 font-bold">Govt. DigiLocker KYC verified</td>
                <td className="py-3.5 text-neutral-400">Manual photocopy at desk</td>
              </tr>
              <tr>
                <td className="py-3.5 font-bold text-black">Cancellation terms</td>
                <td className="py-3.5 text-emerald-700 font-bold">100% refund up to 1 hr before</td>
                <td className="py-3.5 text-neutral-400">Non-refundable / high penalties</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Emergency Assurance Banner */}
      <div className="bg-fs-ink text-white p-6 sm:p-9 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="text-xl font-black tracking-tight">Need safety assistance during your stay?</h3>
          <p className="text-xs text-fs-subtle font-medium max-w-md">
            Our 24/7 Security Operations Center has direct lines to on-duty hotel managers and emergency first responders across all cities.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/support"
            className="px-6 py-3 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-black transition-colors shadow-md inline-flex items-center gap-2"
          >
            <span>Contact Safety Desk</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
