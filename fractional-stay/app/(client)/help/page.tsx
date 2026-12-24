"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Clock,
  QrCode,
  ShieldCheck,
  CreditCard,
  Sparkles,
  ChevronDown,
  ArrowRight,
  Headphones,
  HelpCircle,
  MessageCircle,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FaqItem {
  q: string;
  a: string;
  category: "timing" | "qr" | "hygiene" | "payment" | "amenities";
}

const FAQS: FaqItem[] = [
  {
    category: "timing",
    q: "How does hourly booking work? Do I have to stay overnight?",
    a: "FractionalStay lets you book premium hotel rooms and private workspace suites for durations of 1 to 12 hours. You pick your exact check-in time and duration. There is zero requirement or lock-in to stay overnight. You only pay for the exact hours booked.",
  },
  {
    category: "timing",
    q: "What happens if I arrive earlier or later than my scheduled slot?",
    a: "All bookings include a complimentary 15-minute grace period before check-in and 10-minute departure buffer. If you arrive early, our partner front-desk can grant access if the room has already completed its mandatory UV turnaround. If you arrive late, your check-out time remains fixed to ensure the next guest's sanitization window is protected.",
  },
  {
    category: "timing",
    q: "Can I extend my stay while I'm already in the room?",
    a: "Yes! If the room or an equivalent suite is not booked for the subsequent slot, you can extend directly with 1 tap from your 'My Bookings' pass page at standard hourly rates.",
  },
  {
    category: "qr",
    q: "How does the digital QR Turnstile & Keyless check-in work?",
    a: "Immediately upon booking confirmation, an encrypted dynamic QR code is generated in your account passes. Present this QR code at the hotel's entrance turnstile scanner or front-desk iPad terminal. The scanner validates your active booking window and unlocks the room door without manual paperwork.",
  },
  {
    category: "qr",
    q: "Does my digital QR key expire?",
    a: "Yes, for maximum security, digital QR keys are transient. They activate exactly 15 minutes before your scheduled check-in time and self-revoke 15 minutes after checkout.",
  },
  {
    category: "hygiene",
    q: "What is the mandatory 30-minute UV sanitization buffer?",
    a: "Every room is protected by our proprietary buffer protocol. Between any two hourly guests, the system enforces an unbookable 30-minute window during which hotel housekeeping executes full linen replacement and deploys a medical-grade UV-C disinfection wand.",
  },
  {
    category: "hygiene",
    q: "Are fractional stay rooms shared with anyone else?",
    a: "Never. Every booking on FractionalStay gives you 100% private, exclusive access to the entire hotel room or suite. You are never sharing the room with strangers.",
  },
  {
    category: "payment",
    q: "What is the cancellation and refund policy?",
    a: "We offer a 100% full refund on cancellations made up to 1 hour before your scheduled check-in time. UPI and NetBanking refunds are credited instantly within 15 minutes. Credit card refunds reflect within 1–2 business days.",
  },
  {
    category: "payment",
    q: "Are there any hidden fees or mandatory security deposits?",
    a: "No hidden charges. The price you see at checkout includes statutory GST (18%) and our nominal platform fee. Unlike traditional walk-ins, FractionalStay bookings require zero cash security deposits at the reception.",
  },
  {
    category: "amenities",
    q: "Can I use hotel amenities like the pool, gym, and high-speed WiFi?",
    a: "Yes! During your booked stay duration, you enjoy full guest privileges at the property, including complimentary high-speed WiFi, executive desks, tea/coffee station, room service, and swimming pool/gym access where available.",
  },
  {
    category: "amenities",
    q: "Can I leave my luggage before check-in or after checkout?",
    a: "All FractionalStay verified partner hotels provide complimentary secure luggage storage for up to 6 hours before or after your hourly stay slot.",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Questions", icon: HelpCircle },
  { id: "timing", label: "Hourly Stays & Timing", icon: Clock },
  { id: "qr", label: "QR Pass & Access", icon: QrCode },
  { id: "hygiene", label: "UV Sanitization & Buffers", icon: Sparkles },
  { id: "payment", label: "Pricing & Refunds", icon: CreditCard },
  { id: "amenities", label: "Luggage & Amenities", icon: ShieldCheck },
];

export default function HelpCenterPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQS.filter((faq) => {
    const matchesCat = activeCategory === "all" || faq.category === activeCategory;
    const matchesSearch =
      faq.q.toLowerCase().includes(search.toLowerCase()) ||
      faq.a.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-dvh pt-10 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      {/* Hero Header */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-3">
          <HelpCircle size={14} className="text-fs-primary" />
          <span>FractionalStay Help Desk</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-fs-ink tracking-tight mb-3">
          How can we help your stay?
        </h1>
        <p className="text-xs sm:text-sm text-fs-muted font-medium">
          Find answers regarding hourly booking rules, contactless QR entry, 30-min UV buffers, and instant refunds.
        </p>

        {/* Search input */}
        <div className="relative mt-6 max-w-lg mx-auto">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search keywords: 'cancellation', 'QR key', 'wifi', 'extend'..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 text-xs sm:text-sm bg-white border border-fs-border rounded-full shadow-sm outline-none focus:border-fs-ink focus:ring-2 focus:ring-fs-ink/5 transition-all text-fs-ink"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-8 justify-start sm:justify-center">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer border",
                isActive
                  ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                  : "bg-white text-fs-ink-secondary border-fs-border hover:border-fs-ink hover:text-fs-ink"
              )}
            >
              <Icon size={14} className={isActive ? "text-fs-primary" : ""} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* FAQs Accordion */}
      <div className="space-y-3 mb-16">
        {filtered.length === 0 ? (
          <div className="text-center py-16 bg-white border border-fs-border rounded-2xl p-6">
            <p className="text-3xl mb-2">🔍</p>
            <h3 className="font-bold text-sm text-fs-ink mb-1">No matching questions found</h3>
            <p className="text-xs text-fs-muted mb-4">
              Try searching with another query or contact our 24/7 concierge team directly.
            </p>
            <Link
              href="/support"
              className="inline-flex items-center gap-2 text-xs font-bold bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white px-4 py-2 rounded-full"
            >
              Contact Concierge <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-white border border-fs-border rounded-2xl overflow-hidden transition-all shadow-sm hover:border-fs-border-strong"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-bold text-xs sm:text-sm text-fs-ink">{item.q}</span>
                  <ChevronDown
                    size={16}
                    className={cn("text-neutral-500 transition-transform duration-200 flex-shrink-0", isOpen && "rotate-180 text-black")}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-4 sm:px-5 pb-5 pt-1 text-xs sm:text-sm text-neutral-600 border-t border-neutral-100 font-medium leading-relaxed"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>

      {/* Support Callout Banner */}
      <div className="bg-neutral-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            <Headphones size={14} /> 24/7 Human Concierge
          </div>
          <h3 className="text-xl font-extrabold tracking-tight">Need urgent assistance with your stay?</h3>
          <p className="text-xs text-neutral-400 font-medium max-w-md">
            Our concierge desk is on call 24 hours a day to assist with gate access, cancellations, or extensions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/support"
            className="px-5 py-3 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-extrabold transition-colors shadow-md inline-flex items-center gap-2"
          >
            <span>Open Help Ticket</span>
            <ArrowRight size={14} />
          </Link>
          <a
            href="https://wa.me/919876543210"
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold border border-neutral-700 transition-colors inline-flex items-center gap-1.5"
          >
            <MessageCircle size={14} className="text-emerald-400" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
