"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Headphones,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  ShieldCheck,
  Send,
  CheckCircle2,
  FileQuestion,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

export default function SupportConciergePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [category, setCategory] = useState("gate_access");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !email || !message) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      const ticketId = `FS-TKT-${Math.floor(100000 + Math.random() * 900000)}`;
      setSubmittedTicket(ticketId);
      setSubmitting(false);
      toast.success(`Support Ticket #${ticketId} created! Our concierge will respond within 3 minutes.`);
    }, 800);
  }

  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-5xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Hero Header */}
      <div className="max-w-2xl mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-3">
          <Headphones size={14} className="text-fs-primary" />
          <span>24/7 Priority Concierge</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-fs-ink tracking-tight mb-3">
          We&apos;re here for your hourly stay.
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 font-medium">
          Whether you need immediate turnstile gate clearance, stay extension, or instant refund assistance, our dedicated team is on call.
        </p>
      </div>

      {/* Direct Communication Channels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
        {/* WhatsApp Card */}
        <a
          href="https://wa.me/919876543210"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white border border-neutral-200 rounded-2xl p-5 hover:border-black transition-all shadow-sm group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <MessageCircle size={20} />
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 block mb-0.5">
            Instant Response · &lt; 2 min
          </span>
          <h3 className="font-extrabold text-sm text-fs-ink mb-1">WhatsApp Concierge</h3>
          <p className="text-xs text-neutral-500 mb-3 font-medium">
            Fastest for gate access, turnstile QR issues, or room directions.
          </p>
          <span className="text-xs font-bold text-black inline-flex items-center gap-1 group-hover:underline">
            Chat on WhatsApp <ArrowRight size={12} />
          </span>
        </a>

        {/* Phone Card */}
        <a
          href="tel:18007829669"
          className="bg-white border border-neutral-200 rounded-2xl p-5 hover:border-black transition-all shadow-sm group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-neutral-100 text-black flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <Phone size={20} />
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block mb-0.5">
            Toll-Free 24/7 Hotline
          </span>
          <h3 className="font-extrabold text-sm text-fs-ink mb-1">1800-STAY-NOW</h3>
          <p className="text-xs text-neutral-500 mb-3 font-medium">
            Speak directly with a concierge officer for active reservations.
          </p>
          <span className="text-xs font-bold text-black inline-flex items-center gap-1 group-hover:underline">
            Call Hotline <ArrowRight size={12} />
          </span>
        </a>

        {/* Email Card */}
        <a
          href="mailto:concierge@fractionalstay.com"
          className="bg-white border border-neutral-200 rounded-2xl p-5 hover:border-black transition-all shadow-sm group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-neutral-100 text-black flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <Mail size={20} />
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block mb-0.5">
            Billing & Partnerships
          </span>
          <h3 className="font-extrabold text-sm text-fs-ink mb-1 break-all">concierge@fractionalstay.com</h3>
          <p className="text-xs text-neutral-500 mb-3 font-medium">
            Corporate day-use contracts, GST invoices, and host onboarding.
          </p>
          <span className="text-xs font-bold text-black inline-flex items-center gap-1 group-hover:underline">
            Send Email <ArrowRight size={12} />
          </span>
        </a>
      </div>

      {/* Main Form & Response Guarantee Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Ticket Form */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-3xl p-5 sm:p-8 shadow-sm">
          {submittedTicket ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-black text-fs-ink">Support Ticket Dispatched!</h3>
              <p className="text-xs text-fs-muted max-w-sm mx-auto font-medium">
                Your ticket reference is <strong className="text-fs-ink font-mono">{submittedTicket}</strong>. Our on-duty concierge officer has been paged and will reach out via phone/email shortly.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => {
                    setSubmittedTicket(null);
                    setMessage("");
                  }}
                  className="px-5 py-2.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white text-xs font-bold shadow-md hover:from-fs-primary-hover hover:to-fs-primary-deep transition-colors"
                >
                  Submit Another Query
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="border-b border-fs-border-subtle pb-3 mb-4">
                <h3 className="font-extrabold text-base text-fs-ink">Submit a Concierge Request</h3>
                <p className="text-fs-muted font-medium text-[11px] mt-0.5">
                  Average resolution time: 3 minutes for ongoing stays.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold block mb-1 text-fs-ink">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Siddharth Mehra"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-fs-ink">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="siddharth@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold block mb-1 text-fs-ink">Phone Number (with WhatsApp)</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-fs-ink">Booking Reference (if applicable)</label>
                  <input
                    type="text"
                    placeholder="e.g. FS-MUM-8921"
                    value={bookingRef}
                    onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                    className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1 text-fs-ink">Issue Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium"
                >
                  <option value="gate_access">🚨 Urgent: Turnstile Gate / Digital Keycard Issue</option>
                  <option value="reschedule">Upcoming Reservation: Change Time or Date</option>
                  <option value="refund">Cancellation & Instant Refund Inquiry</option>
                  <option value="hygiene">Room Cleanliness or 30-min UV Buffer Query</option>
                  <option value="host_partner">Hotel Host / Partner Property Operations</option>
                  <option value="other">General Question</option>
                </select>
              </div>

              <div>
                <label className="font-bold block mb-1 text-fs-ink">Describe the details *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Please describe how we can assist you..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-full font-black text-xs bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white shadow-md transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send size={14} />
                  <span>{submitting ? "Submitting to Dispatch..." : "Submit to Concierge"}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Resolution Commitments & FAQ Quicklinks */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-neutral-50 border border-neutral-200 rounded-3xl p-6 space-y-4">
            <h4 className="font-black text-xs uppercase tracking-wider text-neutral-900">
              FractionalStay Resolution Pledges
            </h4>

            <div className="space-y-3.5 text-xs text-neutral-600 font-medium">
              <div className="flex items-start gap-3">
                <Clock size={16} className="text-black flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-black block">3-Minute Active Stay SLA</strong>
                  If your stay has started and you face gate friction, our dispatch officer can remotely override turnstile entry in seconds.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck size={16} className="text-black flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-black block">100% Refund Protection</strong>
                  If a partner hotel is unable to honor your reserved suite, you receive an immediate 100% refund plus a ₹500 stay credit.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <AlertCircle size={16} className="text-black flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-black block">No-Question 1-Hour Cancel</strong>
                  Cancel up to 1 hour before scheduled check-in directly from your account dashboard with zero deduction.
                </div>
              </div>
            </div>
          </div>

          <div className="border border-neutral-200 rounded-3xl p-6 bg-white space-y-3">
            <h4 className="font-bold text-xs text-neutral-900 flex items-center gap-2">
              <FileQuestion size={14} /> Common Questions
            </h4>
            <ul className="space-y-2 text-xs text-neutral-600 font-medium">
              <li>
                <Link href="/help" className="hover:text-black hover:underline inline-flex items-center gap-1.5">
                  → How to use the Digital QR Turnstile Key
                </Link>
              </li>
              <li>
                <Link href="/cancellation" className="hover:text-black hover:underline inline-flex items-center gap-1.5">
                  → Step-by-step Cancellation & Instant Refund Guide
                </Link>
              </li>
              <li>
                <Link href="/safety" className="hover:text-black hover:underline inline-flex items-center gap-1.5">
                  → 30-minute UV-C Sanitization protocol explained
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
