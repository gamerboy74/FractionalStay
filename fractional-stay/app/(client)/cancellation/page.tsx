"use client";

import Link from "next/link";
import {
  RotateCcw,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Zap,
} from "lucide-react";

export default function CancellationPolicyPage() {
  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Header */}
      <div className="max-w-2xl mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-3">
          <RotateCcw size={14} className="text-fs-primary" />
          <span>Fair & Transparent Policy</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-fs-ink tracking-tight mb-3">
          1-Hour Super Flexible Cancellation.
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 font-medium leading-relaxed">
          Flight delayed? Meeting rescheduled? Cancel your hourly stay up to 1 hour before scheduled check-in for an instant 100% refund, no questions asked.
        </p>
      </div>

      {/* Primary Guarantee Card */}
      <div className="bg-white border border-neutral-200 rounded-3xl p-5 sm:p-8 shadow-sm mb-10">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-neutral-100">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Zap size={24} />
          </div>
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-emerald-600">The 60-Minute Rule</span>
            <h2 className="text-lg font-black text-fs-ink">100% Full Refund Guarantee</h2>
          </div>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-neutral-700 leading-relaxed font-medium">
          <p>
            Whenever you cancel a reservation at least <strong>60 minutes prior</strong> to your selected check-in time, you will receive a complete 100% refund of the room fee, platform fee, and all taxes.
          </p>
          <p>
            You can trigger your cancellation with a single tap directly inside your <Link href="/account/bookings" className="text-black font-bold underline">My Bookings</Link> dashboard without needing to speak to a call center agent.
          </p>
        </div>
      </div>

      {/* Refund Speed & Channels Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10 text-xs">
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400">Payment Channel</span>
          <h4 className="font-extrabold text-sm text-fs-ink">UPI & Wallets</h4>
          <p className="text-neutral-500 font-medium">Google Pay, PhonePe, Paytm, BHIM</p>
          <div className="pt-2">
            <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-black text-[11px]">
              Instant (&lt; 15 mins)
            </span>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400">Payment Channel</span>
          <h4 className="font-extrabold text-sm text-fs-ink">Credit / Debit Cards</h4>
          <p className="text-neutral-500 font-medium">Visa, Mastercard, RuPay, Amex</p>
          <div className="pt-2">
            <span className="inline-block px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800 font-black text-[11px]">
              1 to 2 Business Days
            </span>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400">Payment Channel</span>
          <h4 className="font-extrabold text-sm text-fs-ink">NetBanking</h4>
          <p className="text-neutral-500 font-medium">HDFC, ICICI, SBI, Axis, Kotak</p>
          <div className="pt-2">
            <span className="inline-block px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800 font-black text-[11px]">
              2 to 3 Business Days
            </span>
          </div>
        </div>
      </div>

      {/* Rules for Cancellations Within 1 Hour */}
      <div className="bg-white border border-neutral-200 rounded-3xl p-5 sm:p-8 shadow-sm mb-12 space-y-4">
        <h3 className="font-black text-base text-fs-ink flex items-center gap-2">
          <AlertCircle size={18} className="text-neutral-800" />
          What happens within 1 hour of check-in?
        </h3>
        <p className="text-xs sm:text-sm text-neutral-600 font-medium leading-relaxed">
          Because hotel housekeeping initiates the mandatory 30-minute UV sanitization buffer 45 minutes prior to your arrival, cancellations made less than 1 hour before check-in incur a retention fee equal to the <strong>first hour&apos;s base rate</strong> to compensate the property for held inventory. Any remaining hours and add-on fees are refunded immediately.
        </p>
        <p className="text-xs sm:text-sm text-neutral-600 font-medium leading-relaxed">
          <strong>Free Reschedule:</strong> Alternatively, you can reschedule your stay slot to any other time on the same date for free without incurring any cancellation penalty.
        </p>
      </div>

      {/* Action CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-5 sm:p-6 rounded-2xl bg-neutral-100 gap-4">
        <div>
          <h4 className="font-extrabold text-sm text-black">Have a booking you need to cancel or change?</h4>
          <p className="text-xs text-neutral-600 font-medium mt-0.5">Visit your trips dashboard to review or cancel your pass.</p>
        </div>
        <Link
          href="/account/bookings"
          className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
        >
          <span>Go to My Bookings</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
