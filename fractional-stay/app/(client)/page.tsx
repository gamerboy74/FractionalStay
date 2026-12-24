"use client";

import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useRef, useEffect } from "react";
import Image from "next/image";
import {
  MapPin,
  Clock,
  Calendar,
  ArrowRight,
  Star,
  Users,
  Building2,
  Zap,
  ShieldCheck,
  Award,
  Search,
  Check,
  Copy,
  Tag,
  ChevronRight,
  Plane,
  Briefcase,
  GraduationCap,
  Coffee,
  Wifi,
  Sparkles,
  ChevronDown,
  Lock,
  Bed,
  HelpCircle,
  TrendingUp,
} from "lucide-react";
import { HotelCard } from "@/components/hotel/hotel-card";
import { HotelCardSkeleton } from "@/components/ui/skeleton";
import { fadeUp, staggerChildren, scaleIn } from "@/lib/motion";
import { useFeaturedHotelsQuery } from "@/lib/queries";
import { cn, formatINR } from "@/lib/utils";
import { CURATED_TIME_SLOTS, DURATION_PACKAGES, POPULAR_CITIES } from "@/lib/constants";
import { toast } from "sonner";

// ── Service Tabs (Goibibo Inspired) ──
const SERVICE_TABS = [
  { id: "hourly", label: "Hourly Stays", badge: "1–12h", icon: Clock },
  { id: "daypass", label: "Day Work Pass", badge: "10 AM–6 PM", icon: Briefcase },
  { id: "transit", label: "Airport Transit", badge: "Near T3/T2", icon: Plane },
  { id: "exam", label: "Study & Exam Pods", badge: "Soundproof", icon: GraduationCap },
];

// ── Airbnb-style Category Bar ──
const AIRBNB_CATEGORIES = [
  { id: "all", label: "All Stays", icon: Sparkles, count: "500+" },
  { id: "transit", label: "Airport Layover", icon: Plane, count: "120+" },
  { id: "work", label: "Work & WiFi Pods", icon: Briefcase, count: "180+" },
  { id: "exam", label: "Silent Exam Stays", icon: GraduationCap, count: "75+" },
  { id: "nap", label: "Daybed & Shower", icon: Bed, count: "210+" },
  { id: "luxury", label: "5-Star Suites", icon: Award, count: "64" },
  { id: "coffee", label: "Coffee Lounges", icon: Coffee, count: "90+" },
];

// ── Goibibo-style Verified Transit & Business Corridors ──
const TRANSIT_CORRIDORS = [
  {
    city: "Mumbai",
    hub: "BKC & Airport T2",
    description: "Financial hub, diamond bourses, and 10 mins from domestic & international terminals",
    rate: 399,
    rating: 4.9,
    image: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=800&q=80",
    slug: "Mumbai",
    tags: ["500Mbps WiFi", "Direct T2 Shuttle"],
  },
  {
    city: "Delhi NCR",
    hub: "Aerocity & Cyber City",
    description: "5 mins to IGI Airport T3 and direct expressway connectivity to DLF Cyber Hub",
    rate: 499,
    rating: 4.88,
    image: "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=80",
    slug: "Delhi",
    tags: ["Soundproof Windows", "24/7 Buffet"],
  },
  {
    city: "Bengaluru",
    hub: "Indiranagar & Tech Corridor",
    description: "Central startup district with 4K workstations, ergonomic chairs, and cafes",
    rate: 449,
    rating: 4.92,
    image: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=80",
    slug: "Bengaluru",
    tags: ["Dual-Monitor Desks", "Metro 200m"],
  },
  {
    city: "Hyderabad",
    hub: "HITEC City & Madhapur",
    description: "Prime IT cyber corridor with gigabit connectivity, quiet pods, and instant turnstiles",
    rate: 349,
    rating: 4.85,
    image: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80",
    slug: "Hyderabad",
    tags: ["Dedicated Fiber", "Interview Ready"],
  },
  {
    city: "Pune",
    hub: "Koregaon Park & Viman Nagar",
    description: "Quiet garden suites, study zones for UPSC/MPSC aspirants, and airport access",
    rate: 299,
    rating: 4.87,
    image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80",
    slug: "Pune",
    tags: ["Garden Study", "Organic Cafe"],
  },
  {
    city: "Chennai",
    hub: "T. Nagar & Central Hub",
    description: "Commercial center ideal for consulate visits, shopping transit, and rail commuters",
    rate: 319,
    rating: 4.82,
    image: "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=80",
    slug: "Chennai",
    tags: ["Central Station 2km", "Filter Coffee"],
  },
];

// ── Goibibo-style Promo Codes / Offers ──
const PROMO_OFFERS = [
  {
    code: "TRANSIT20",
    title: "Airport Transit Pass",
    discount: "Flat ₹300 OFF",
    desc: "Valid on 4+ hour stays within 5 km of BOM, DEL, or BLR terminals",
    badge: "Most Used",
    expiry: "Valid today",
  },
  {
    code: "WORKSPRINT",
    title: "Full Day Worksuite",
    discount: "25% OFF Day Pass",
    desc: "10 AM to 6 PM access with dedicated high-speed desk & hot showers",
    badge: "Remote Tech",
    expiry: "No lock-in",
  },
  {
    code: "EXAMREST",
    title: "Acoustic Silence Pod",
    discount: "Flat ₹150 OFF",
    desc: "Strictly quiet floors with soundproof walls for exam prep",
    badge: "Students",
    expiry: "Zero paperwork",
  },
];

// ── Airbnb-style Verified Guest Community Reviews ──
const VERIFIED_COMMUNITY_REVIEWS = [
  {
    author: "Vikram Malhotra",
    role: "Senior Enterprise Architect",
    location: "Mumbai · BKC Hub",
    duration: "4 Hours Stay",
    rating: 5,
    tag: "Flight Layover & Board Call",
    text: "Had a 5-hour layover between Dubai and Bangalore. The 500Mbps fiber connection and high-pressure rain shower blew away any executive lounge. Contactless QR turnstile entry in under 20 seconds.",
    avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
    date: "Stayed 2 days ago",
  },
  {
    author: "Dr. Sneha Reddy",
    role: "Medical Licensing Fellow",
    location: "Bengaluru · TechHub",
    duration: "3 Hours Stay",
    rating: 5,
    tag: "Pre-Exam Acoustic Silence",
    text: "Needed absolute acoustic silence before my board exam. The soundproof walls and natural daylight workspace were incredible. Zero street noise, clean linen, and cold bottled water included.",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    date: "Stayed last week",
  },
  {
    author: "Arjun Kapoor",
    role: "Venture Partner",
    location: "Delhi · Aerocity T3",
    duration: "2 Hours Stay",
    rating: 5,
    tag: "Transit Refresh & Shower",
    text: "Changed out of travel clothes, took a steaming shower, and took two confidential investor calls from an ergonomic Herman Miller desk. Total game-changer compared to overpriced 24hr hotels.",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    date: "Stayed 3 days ago",
  },
];

// ── Goibibo / Airbnb FAQ ──
const FAQ_ITEMS = [
  {
    question: "How does the contactless QR turnstile check-in work?",
    answer:
      "When you book, an encrypted digital QR access key is instantly generated on your phone. Upon arriving at the partner hotel, hold the QR code up to the lobby scanner or smart elevator turnstile. The door unlocks automatically with zero front desk waiting or physical paperwork.",
  },
  {
    question: "Can I extend my stay if my transit flight is delayed or meeting runs late?",
    answer:
      "Yes! You can extend your room by 1, 2, or 4 hours directly with a single tap in your dashboard up to 15 minutes before your slot expires, subject to room availability. We also offer an optional 1-hour grace window add-on.",
  },
  {
    question: "Are rooms thoroughly sanitized between hourly guests?",
    answer:
      "Every single hourly turnover includes a mandatory 30-minute housekeeping buffer equipped with medical-grade UV sterilization, fresh linen replacement, and a complete bathroom restock before the next guest QR card activates.",
  },
  {
    question: "What is the cancellation and refund policy?",
    answer:
      "We provide 100% full instant refunds on flexible bookings cancelled up to 1 hour before your scheduled check-in time. Refunds are processed back to your original UPI or payment method immediately.",
  },
  {
    question: "What identity documents do I need to present?",
    answer:
      "In compliance with Indian hospitality and local safety regulations, any valid government ID (Aadhaar Card, Passport, Voter ID, or Driving License) is scanned digitally once upon your first entry.",
  },
];

export default function HomePage() {
  const router = useRouter();

  // Search state
  const [activeTab, setActiveTab] = useState("hourly");
  const [city, setCity] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [time, setTime] = useState("10:30");
  const [duration, setDuration] = useState(4);
  const [activeCategory, setActiveCategory] = useState("all");
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activePopover, setActivePopover] = useState<"city" | "time" | "duration" | null>(null);
  const searchDockRef = useRef<HTMLDivElement>(null);

  // Close any open search popover on outside click or Escape
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchDockRef.current && !searchDockRef.current.contains(e.target as Node)) {
        setActivePopover(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActivePopover(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function formatSlotRange(startHHMM: string, hrs: number): string {
    const [hStr, mStr] = startHHMM.split(":");
    const startH = parseInt(hStr || "10", 10);
    const startM = parseInt(mStr || "0", 10);
    const fmt = (totalMins: number) => {
      const wrapped = ((totalMins % 1440) + 1440) % 1440;
      const h24 = Math.floor(wrapped / 60);
      const m = wrapped % 60;
      const ampm = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
    };
    const startTotal = startH * 60 + startM;
    return `${fmt(startTotal)} – ${fmt(startTotal + hrs * 60)}`;
  }

  const selectedTimeObj = CURATED_TIME_SLOTS.find((s) => s.value === time) ?? CURATED_TIME_SLOTS[1];
  const selectedDurationObj = DURATION_PACKAGES.find((p) => p.hours === duration) ?? DURATION_PACKAGES[1];

  // Backend query with TanStack Query caching
  const { data: featuredResponse, isLoading: isFeaturedLoading } = useFeaturedHotelsQuery(activeCategory, duration);

  // Directly derive featured hotels from live database query
  const featuredHotels = featuredResponse?.data ?? [];

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      city: city.trim(),
      date,
      check_in_time: time,
      duration_hours: String(duration),
    });
    router.push(`/search?${params}`);
  }

  function handleQuickCitySelect(selectedCity: string) {
    setCity(selectedCity);
    setActivePopover("time");
  }

  function handleCopyPromo(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedCoupon(code);
    toast.success(`Coupon code ${code} copied! Apply at booking.`);
    setTimeout(() => setCopiedCoupon(null), 3000);
  }

  const today = new Date().toLocaleDateString("en-CA");
  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("en-CA");

  return (
    <div className="min-h-dvh bg-[#FFFFFF] text-fs-ink">
      {/* ── EDITORIAL ASYMMETRIC HERO + CUSTOM SEARCH DOCK ── */}
      <section className="relative pt-8 pb-12 sm:pt-14 sm:pb-18 px-4 sm:px-6 lg:px-8 border-b border-fs-border-subtle overflow-x-clip">
        {/* Warm Champagne & Hibiscus ambient atmosphere */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 55% at 82% 18%, rgba(232, 54, 99, 0.09) 0%, rgba(212, 163, 89, 0.06) 45%, transparent 78%), radial-gradient(45% 45% at 12% 12%, rgba(212, 163, 89, 0.07) 0%, transparent 72%)",
            }}
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto">
          {/* Asymmetric Split Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center mb-10">
            {/* Left Column: Editorial Serif Headline */}
            <div className="lg:col-span-7 text-center lg:text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-fs-primary mb-4">
                Flexible Daytime Hospitality · India
              </p>

              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-[4.5rem] text-fs-ink leading-[1.04] tracking-[-0.02em] mb-4">
                Your private suite.
                <br />
                <span className="italic text-fs-primary">Only the hours you need.</span>
              </h1>

              <p className="text-sm sm:text-base text-fs-muted max-w-xl mx-auto lg:mx-0 mb-7 font-medium leading-relaxed">
                Skip overnight markups. Reserve verified hotel suites, airport transit rooms, and quiet work pods for{" "}
                <strong className="text-fs-ink font-semibold">1 to 12 hours</strong> with instant QR turnstile entry.
              </p>

              {/* Editorial Key Metrics Row */}
              <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-8 pt-5 border-t border-fs-border">
                <div>
                  <p className="font-mono text-lg sm:text-xl font-bold text-fs-ink tabular-nums">1–12h</p>
                  <p className="text-[11px] text-fs-muted font-medium">Custom check-in slots</p>
                </div>
                <div className="h-7 w-px bg-fs-border hidden sm:block" />
                <div>
                  <p className="font-mono text-lg sm:text-xl font-bold text-fs-ink tabular-nums">30m UV</p>
                  <p className="text-[11px] text-fs-muted font-medium">Sanitization buffer</p>
                </div>
                <div className="h-7 w-px bg-fs-border hidden sm:block" />
                <div>
                  <p className="font-mono text-lg sm:text-xl font-bold text-fs-ink tabular-nums">₹299/hr</p>
                  <p className="text-[11px] text-fs-muted font-medium">Starting suite rate</p>
                </div>
              </div>
            </div>

            {/* Right Column: Editorial Suite Visual + Live Day-Pass Preview */}
            <div className="hidden lg:block lg:col-span-5">
              <div className="relative mx-auto max-w-md">
                {/* Main Suite Photography Card */}
                <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden border border-fs-border shadow-[0_24px_60px_-20px_rgba(24,24,27,0.22)]">
                  <Image
                    src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=85"
                    alt="Quiet daytime executive suite"
                    fill
                    priority
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                  <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-[11px] font-bold text-fs-ink shadow-sm">
                    <ShieldCheck size={13} className="text-fs-success" />
                    <span>UV Buffer Certified</span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[11px] text-white/80 font-medium">Mumbai · BKC Hub</p>
                      <p className="font-display text-2xl leading-tight">Executive Day Suite</p>
                    </div>
                    <span className="font-mono text-xs font-bold bg-white/20 backdrop-blur-md border border-white/25 px-2.5 py-1 rounded-full tabular-nums">
                      ★ 4.92
                    </span>
                  </div>
                </div>

                {/* Floating Live Turnstile Pass Preview Card */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="relative -mt-8 mx-4 rounded-2xl bg-fs-ink text-white p-4 border border-white/10 shadow-[0_18px_40px_-10px_rgba(24,24,27,0.45)]"
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-300">
                        Live Pass Preview
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-neutral-400 tabular-nums">FS-BKC-9281</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-bold text-white tabular-nums">
                        {formatSlotRange(time, duration)}
                      </p>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        {duration}h {selectedDurationObj.tag} · {city.trim() || "Select any city"}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-fs-primary/20 border border-fs-primary/40 text-[10px] font-mono font-semibold text-white whitespace-nowrap">
                      +30m UV
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>

          {/* ── MAIN SEARCH WIDGET: SERVICE TABS + CUSTOM POPOVER CAPSULE ── */}
          <div ref={searchDockRef} className="max-w-5xl mx-auto">
            {/* Service category switcher with smooth layoutId indicator */}
            <div className="flex items-center justify-start sm:justify-center lg:justify-start gap-1 sm:gap-1.5 mb-3 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
              {SERVICE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === "transit") {
                        setDuration(4);
                        setTime("12:00");
                      } else if (tab.id === "daypass") {
                        setDuration(8);
                        setTime("10:00");
                      } else if (tab.id === "exam") {
                        setDuration(4);
                        setTime("09:00");
                      }
                    }}
                    className={cn(
                      "relative flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer",
                      isActive ? "text-white" : "text-fs-muted hover:text-fs-ink"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="service-tab-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-fs-ink shadow-sm"
                      />
                    )}
                    <Icon size={14} className={cn("relative z-10", isActive ? "text-fs-primary" : "text-fs-muted")} />
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={cn(
                        "relative z-10 font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums",
                        isActive ? "bg-white/15 text-white" : "bg-fs-surface text-fs-muted border border-fs-border-subtle"
                      )}
                    >
                      {tab.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Floating Capsule Search Dock */}
            <div className="bg-white rounded-3xl sm:rounded-full border border-fs-border shadow-[0_12px_36px_-10px_rgba(24,24,27,0.12)] p-2 sm:p-2 transition-all focus-within:border-fs-ink">
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center">
                {/* 1. Destination / Where */}
                <div
                  className={cn(
                    "relative flex-[1.2] px-4 py-2.5 sm:py-2 text-left border-b sm:border-b-0 sm:border-r border-fs-border-subtle rounded-2xl sm:rounded-l-full transition-colors cursor-pointer",
                    activePopover === "city" ? "bg-fs-surface" : "hover:bg-fs-surface/70"
                  )}
                  onClick={() => setActivePopover("city")}
                >
                  <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-fs-muted block mb-0.5">
                    Where
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      setActivePopover("city");
                    }}
                    placeholder="City, airport, or hub…"
                    className="w-full bg-transparent text-xs font-bold text-fs-ink placeholder:text-fs-subtle outline-none truncate"
                  />

                  <AnimatePresence>
                    {activePopover === "city" && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-full left-0 mt-3 w-full sm:w-96 max-h-[65dvh] overflow-y-auto bg-white border border-fs-border rounded-3xl shadow-[0_24px_56px_-12px_rgba(24,24,27,0.18)] p-4 z-50 text-left"
                      >
                        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-fs-border-subtle">
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-fs-muted">
                            Popular Hourly Hubs
                          </span>
                          <button
                            type="button"
                            onClick={() => setActivePopover(null)}
                            className="text-xs text-fs-muted hover:text-fs-ink font-semibold cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                          {[
                            { name: "Mumbai", desc: "BKC, Bandra & Airport T2", count: "140+ rooms" },
                            { name: "Delhi", desc: "Aerocity IGI T3 & Gurugram Cyber City", count: "115+ rooms" },
                            { name: "Bengaluru", desc: "Indiranagar, Koramangala & Whitefield", count: "160+ rooms" },
                            { name: "Hyderabad", desc: "HITEC City & Madhapur IT Corridor", count: "90+ rooms" },
                            { name: "Pune", desc: "Koregaon Park & Viman Nagar", count: "65+ rooms" },
                            { name: "Chennai", desc: "T. Nagar & Central Railway Hub", count: "45+ rooms" },
                          ].map((item) => (
                            <button
                              key={item.name}
                              type="button"
                              onClick={() => handleQuickCitySelect(item.name)}
                              className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-fs-surface transition-colors cursor-pointer text-left"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-fs-surface border border-fs-border-subtle flex items-center justify-center text-fs-ink">
                                  <MapPin size={15} />
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-fs-ink">{item.name}</p>
                                  <p className="text-[10px] text-fs-muted">{item.desc}</p>
                                </div>
                              </div>
                              <span className="font-mono text-[10px] font-medium text-fs-subtle tabular-nums">{item.count}</span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 2. Stay Date */}
                <div className="flex-1 px-4 py-2.5 sm:py-2 text-left border-b sm:border-b-0 sm:border-r border-fs-border-subtle hover:bg-fs-surface/70 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <label htmlFor="hero-date" className="text-[10px] font-bold uppercase tracking-[0.12em] text-fs-muted">
                      Stay Date
                    </label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setDate(today)}
                        className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded font-semibold transition-all cursor-pointer",
                          date === today ? "bg-fs-ink text-white" : "text-fs-muted hover:text-fs-ink"
                        )}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setDate(tomorrow)}
                        className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded font-semibold transition-all cursor-pointer",
                          date === tomorrow ? "bg-fs-ink text-white" : "text-fs-muted hover:text-fs-ink"
                        )}
                      >
                        Tmrw
                      </button>
                    </div>
                  </div>
                  <input
                    id="hero-date"
                    type="date"
                    value={date}
                    min={today}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-transparent text-xs font-bold font-mono tabular-nums text-fs-ink outline-none cursor-pointer"
                  />
                </div>

                {/* 3. Check-in Time (Custom Popover — no native <select>) */}
                <div className="relative flex-1 sm:border-r border-b sm:border-b-0 border-fs-border-subtle">
                  <button
                    type="button"
                    aria-expanded={activePopover === "time"}
                    onClick={() => setActivePopover(activePopover === "time" ? null : "time")}
                    className={cn(
                      "w-full px-4 py-2.5 sm:py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2",
                      activePopover === "time" ? "bg-fs-surface" : "hover:bg-fs-surface/70"
                    )}
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-fs-muted block mb-0.5">
                        Check-in
                      </span>
                      <span className="text-xs font-bold font-mono tabular-nums text-fs-ink block truncate">
                        {selectedTimeObj.label}
                      </span>
                    </div>
                    <ChevronDown
                      size={14}
                      className={cn(
                        "text-fs-muted transition-transform flex-shrink-0",
                        activePopover === "time" && "rotate-180 text-fs-primary"
                      )}
                    />
                  </button>

                  <AnimatePresence>
                    {activePopover === "time" && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-full left-0 sm:left-1/2 sm:-translate-x-1/2 mt-3 w-full sm:w-72 max-h-[65dvh] overflow-y-auto bg-white border border-fs-border rounded-3xl shadow-[0_24px_56px_-12px_rgba(24,24,27,0.18)] p-4 z-50 text-left"
                      >
                        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-fs-border-subtle">
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-fs-muted">
                            Arrival Time Slot
                          </span>
                          <span className="font-mono text-[10px] text-fs-primary font-semibold">IST</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {CURATED_TIME_SLOTS.map((slot) => {
                            const active = time === slot.value;
                            return (
                              <button
                                key={slot.value}
                                type="button"
                                onClick={() => {
                                  setTime(slot.value);
                                  setActivePopover("duration");
                                }}
                                className={cn(
                                  "p-2.5 rounded-xl border text-left transition-all cursor-pointer",
                                  active
                                    ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                                    : "bg-white border-fs-border hover:border-fs-ink text-fs-ink"
                                )}
                              >
                                <span className="font-mono text-xs font-bold block tabular-nums">{slot.label}</span>
                                <span className={cn("text-[10px]", active ? "text-neutral-300" : "text-fs-muted")}>
                                  {slot.period}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 4. Duration (Custom Popover — no native <select>) */}
                <div className="relative flex-1">
                  <button
                    type="button"
                    aria-expanded={activePopover === "duration"}
                    onClick={() => setActivePopover(activePopover === "duration" ? null : "duration")}
                    className={cn(
                      "w-full px-4 py-2.5 sm:py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2",
                      activePopover === "duration" ? "bg-fs-surface" : "hover:bg-fs-surface/70"
                    )}
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-fs-muted block mb-0.5">
                        Duration
                      </span>
                      <span className="text-xs font-bold text-fs-ink block truncate">
                        <span className="font-mono tabular-nums">{selectedDurationObj.label}</span> · {selectedDurationObj.tag}
                      </span>
                    </div>
                    <ChevronDown
                      size={14}
                      className={cn(
                        "text-fs-muted transition-transform flex-shrink-0",
                        activePopover === "duration" && "rotate-180 text-fs-primary"
                      )}
                    />
                  </button>

                  <AnimatePresence>
                    {activePopover === "duration" && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-full right-0 mt-3 w-full sm:w-80 max-h-[65dvh] overflow-y-auto bg-white border border-fs-border rounded-3xl shadow-[0_24px_56px_-12px_rgba(24,24,27,0.18)] p-4 z-50 text-left"
                      >
                        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-fs-border-subtle">
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-fs-muted">
                            Stay Package
                          </span>
                          <span className="font-mono text-[10px] text-fs-muted tabular-nums">
                            {formatSlotRange(time, duration)}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {DURATION_PACKAGES.map((pkg) => {
                            const active = duration === pkg.hours;
                            return (
                              <button
                                key={pkg.hours}
                                type="button"
                                onClick={() => {
                                  setDuration(pkg.hours);
                                  setActivePopover(null);
                                }}
                                className={cn(
                                  "w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2",
                                  active
                                    ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                                    : "bg-white border-fs-border hover:border-fs-ink text-fs-ink"
                                )}
                              >
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold tabular-nums">{pkg.hours} Hours</span>
                                    <span className={cn("text-xs font-semibold", active ? "text-neutral-200" : "text-fs-ink-secondary")}>
                                      {pkg.tag}
                                    </span>
                                  </div>
                                  <p className={cn("text-[10px] mt-0.5", active ? "text-neutral-300" : "text-fs-muted")}>
                                    {pkg.desc}
                                  </p>
                                </div>
                                {"popular" in pkg && pkg.popular && (
                                  <span
                                    className={cn(
                                      "text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0",
                                      active ? "bg-fs-primary text-white" : "bg-fs-primary-soft text-fs-primary"
                                    )}
                                  >
                                    Popular
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 5. Search CTA Button */}
                <div className="p-1 sm:p-0 sm:pl-2 sm:pr-0.5 flex justify-end">
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-bold text-xs shadow-[0_6px_18px_rgba(232,54,99,0.3)] transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer group"
                  >
                    <Search size={15} className="group-hover:scale-110 transition-transform" />
                    <span>Search</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Quick popular hubs underneath */}
            <div className="flex items-center justify-center lg:justify-start gap-2 mt-4 flex-wrap text-xs text-fs-muted">
              <span className="font-semibold text-fs-ink-secondary">Popular:</span>
              {[
                { label: "BOM Airport T2", query: "Mumbai" },
                { label: "Aerocity T3 Delhi", query: "Delhi" },
                { label: "BKC Mumbai", query: "Mumbai" },
                { label: "Indiranagar BLR", query: "Bengaluru" },
                { label: "HITEC City HYD", query: "Hyderabad" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setCity(item.query);
                    const params = new URLSearchParams({
                      city: item.query,
                      date,
                      check_in_time: time,
                      duration_hours: String(duration),
                    });
                    router.push(`/search?${params}`);
                  }}
                  className="px-2.5 py-1 rounded-full border border-fs-border bg-white/80 hover:border-fs-ink hover:text-fs-ink transition-all cursor-pointer font-medium text-[11px]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. AIRBNB-STYLE CATEGORY ROW / FILTER BAR ── */}
      <section className="border-b border-fs-border-subtle bg-white sticky top-18 z-20 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            {AIRBNB_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "relative flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer",
                    isActive ? "text-white" : "text-fs-muted hover:text-fs-ink"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="home-category-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-fs-ink shadow-sm"
                    />
                  )}
                  <Icon size={14} className={cn("relative z-10", isActive ? "text-fs-primary" : "text-fs-muted")} />
                  <span className="relative z-10">{cat.label}</span>
                  <span
                    className={cn(
                      "relative z-10 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums",
                      isActive ? "bg-white/20 text-white" : "bg-fs-surface text-fs-muted"
                    )}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          <Link
            href="/search"
            className="text-xs font-bold text-fs-ink hover:text-fs-primary flex items-center gap-1 flex-shrink-0 underline decoration-fs-border ml-4"
          >
            <span>View 500+ listings</span>
            <ChevronRight size={14} />
          </Link>
        </div>
      </section>

      {/* ── 4. HOURLY DEALS & COUPONS CAROUSEL ── */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black text-fs-muted uppercase tracking-wider mb-1">
              <Tag size={13} className="text-fs-primary" /> Verified Offers & Day Vouchers
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-fs-ink">
              Featured Micro-Stay Deals
            </h2>
          </div>
          <span className="text-xs text-fs-muted font-semibold hidden sm:inline">
            Direct instant redemption at check-out
          </span>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2 no-scrollbar md:grid md:grid-cols-3 md:gap-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible">
          {PROMO_OFFERS.map((offer) => (
            <div
              key={offer.code}
              className="w-[82vw] max-w-[300px] snap-start flex-shrink-0 md:w-auto md:max-w-none bg-white border border-fs-border rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-fs-surface text-fs-ink border border-fs-border">
                    {offer.badge}
                  </span>
                  <span className="text-[11px] font-bold text-fs-success">{offer.discount}</span>
                </div>
                <h3 className="font-extrabold text-sm text-fs-ink mb-1">{offer.title}</h3>
                <p className="text-xs text-fs-muted font-medium leading-relaxed mb-4">{offer.desc}</p>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-md bg-neutral-100 text-neutral-900 border border-neutral-200">
                    {offer.code}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-medium">{offer.expiry}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyPromo(offer.code)}
                  className="text-xs font-bold text-neutral-800 hover:text-black flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  {copiedCoupon === offer.code ? (
                    <>
                      <Check size={12} className="text-emerald-600" />
                      <span className="text-emerald-600 font-bold">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 5. AIRBNB-STYLE CURATED STAYS GRID ── */}
      <section className="py-8 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black text-fs-muted uppercase tracking-wider mb-1">
              <Award size={14} className="text-fs-primary" /> Top Rated by Daytime Travelers
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-fs-ink tracking-tight">
              Curated Hourly Suites
            </h2>
          </div>
          <Link
            href="/search"
            className="text-xs font-bold text-fs-ink hover:text-fs-primary flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>Explore all properties ({featuredHotels.length}+ available)</span>
            <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        {isFeaturedLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <HotelCardSkeleton key={i} />
            ))}
          </div>
        ) : featuredHotels.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-fs-border bg-fs-surface">
            <p className="text-sm font-bold text-fs-ink">No properties matching this category yet.</p>
            <p className="text-xs text-fs-muted mt-1">Try switching categories or explore all hourly stays across Indian cities.</p>
            <Link
              href="/search"
              className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white text-xs font-bold hover:from-fs-primary-hover hover:to-fs-primary-deep transition-colors"
            >
              <span>Explore All Stays</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        ) : (
          <motion.div
            className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6"
            variants={staggerChildren}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            {featuredHotels.map((h) => (
              <motion.div key={h.hotel_id} variants={fadeUp}>
                <HotelCard hotel={h} filters={{ duration_hours: duration, date, check_in_time: time }} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* ── 6. TRANSIT CORRIDORS & CITY CARDS ── */}
      <section className="py-12 sm:py-14 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-fs-border-subtle">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fs-primary mb-2">
            Transit Districts
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-fs-ink tracking-tight mb-2">
            Top Indian Business & Airport Hubs
          </h2>
          <p className="text-xs sm:text-sm text-fs-muted font-medium">
            Walk directly from your terminal or metro station into a quiet, equipped suite.
          </p>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-3 px-3 pb-2 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 md:mx-0 md:px-0 md:pb-0 md:overflow-visible">
          {TRANSIT_CORRIDORS.map((corridor) => (
            <div
              key={corridor.city}
              onClick={() => {
                const params = new URLSearchParams({
                  city: corridor.slug,
                  date,
                  check_in_time: time,
                  duration_hours: String(duration),
                });
                router.push(`/search?${params}`);
              }}
              className="w-[62vw] max-w-[230px] snap-start flex-shrink-0 md:w-auto md:max-w-none group bg-white rounded-2xl border border-neutral-200 overflow-hidden shadow-sm hover:shadow-md hover:border-black/30 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="relative h-28 sm:h-44 w-full bg-neutral-100 overflow-hidden">
                <Image
                  src={corridor.image}
                  alt={corridor.city}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute top-2 right-2 sm:top-3 sm:right-3 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white/95 text-black text-[10px] sm:text-xs font-bold shadow-sm flex items-center gap-0.5 sm:gap-1">
                  <Star size={10} className="fill-amber-500 text-amber-500 sm:w-3 sm:h-3" />
                  <span>{corridor.rating}</span>
                </div>
                <div className="absolute bottom-2 left-2.5 right-2 sm:bottom-3 sm:left-3 text-white">
                  <p className="text-sm sm:text-lg font-black leading-none truncate">{corridor.city}</p>
                  <p className="text-[10px] sm:text-xs text-neutral-200 font-medium mt-0.5 truncate">{corridor.hub}</p>
                </div>
              </div>

              <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between">
                <div className="hidden sm:block">
                  <p className="text-xs text-neutral-600 leading-relaxed font-medium mb-3">
                    {corridor.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {corridor.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200/60"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="sm:pt-3 sm:border-t border-neutral-100 flex items-center justify-between gap-1">
                  <div className="min-w-0">
                    <span className="hidden sm:inline text-xs text-neutral-400 font-medium">From </span>
                    <span className="text-xs sm:text-base font-black text-neutral-900 tabular-nums">
                      {formatINR(corridor.rate)}
                    </span>
                    <span className="text-[10px] sm:text-xs text-neutral-500 font-medium">/hr</span>
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold text-black flex items-center gap-0.5 sm:gap-1 group-hover:translate-x-0.5 transition-transform flex-shrink-0">
                    <span className="sm:hidden">Explore</span>
                    <span className="hidden sm:inline">Search Hub</span>
                    <ChevronRight size={12} className="sm:w-3.5 sm:h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 7. AIRBNB-STYLE "WHY HOURLY BEATS 24-HR HOTELS" COMPARISON ── */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto border-t border-fs-border-subtle scroll-mt-24">
        <div className="text-center max-w-xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fs-surface border border-fs-border text-fs-ink text-xs font-black mb-2">
            <TrendingUp size={13} className="text-fs-primary" /> Transparent Comparison
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-fs-ink tracking-tight mb-2">
            The Traditional Hotel Trap vs FractionalStay
          </h2>
          <p className="text-xs sm:text-sm text-fs-muted font-medium">
            Why pay for 24 hours of unused sleep when you only need a high-pressure shower and a quiet desk?
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Traditional Hotel Card */}
          <div className="bg-fs-surface border border-fs-border rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-fs-border">
              <h3 className="font-black text-base text-fs-ink">Standard 24h Hotels</h3>
              <span className="text-xs font-bold text-fs-danger bg-fs-primary-soft px-2.5 py-0.5 rounded-full border border-fs-primary/20">
                Rigid Model
              </span>
            </div>

            <ul className="space-y-3.5 text-xs text-fs-ink-secondary font-medium">
              <li className="flex items-start gap-2.5">
                <span className="text-fs-danger font-bold mt-0.5">✕</span>
                <span>
                  <strong className="text-fs-ink">Overnight Lock-in:</strong> Forced to pay ₹4,500 – ₹9,000 even if staying for just 3 hours between flights.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-danger font-bold mt-0.5">✕</span>
                <span>
                  <strong className="text-fs-ink">Inflexible Check-in:</strong> Strict 2:00 PM check-in and 11:00 AM checkout. Early check-in costs 50% extra.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-danger font-bold mt-0.5">✕</span>
                <span>
                  <strong className="text-fs-ink">Front Desk Queues:</strong> 15 to 25 minute waits for manual passport copies and voucher stamps.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-danger font-bold mt-0.5">✕</span>
                <span>
                  <strong className="text-fs-ink">Slow WiFi:</strong> Often throttled hotel guest Wi-Fi requiring daily portal logins.
                </span>
              </li>
            </ul>
          </div>

          {/* FractionalStay Airbnb Rausch Card */}
          <div className="bg-white border-2 border-fs-primary rounded-3xl p-6 space-y-4 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-fs-primary text-white text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-bl-xl">
              Modern Standard
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-fs-border-subtle">
              <h3 className="font-black text-base text-fs-ink">FractionalStay Hourly</h3>
              <span className="text-xs font-bold text-fs-success bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                100% Flexible
              </span>
            </div>

            <ul className="space-y-3.5 text-xs text-fs-ink-secondary font-medium">
              <li className="flex items-start gap-2.5">
                <span className="text-fs-primary font-black mt-0.5">✓</span>
                <span>
                  <strong className="text-fs-ink">Pay by the Hour:</strong> Book 1 to 12 hours from ₹299/hr. Save up to 75% on daytime stays.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-primary font-black mt-0.5">✓</span>
                <span>
                  <strong className="text-fs-ink">24/7 Custom Time Slots:</strong> Check in at 9:00 AM, 1:30 PM, or 10:00 PM. The clock starts when you choose.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-primary font-black mt-0.5">✓</span>
                <span>
                  <strong className="text-fs-ink">20-Second QR Keycard:</strong> Scan your phone at the lobby turnstile. No front desk waiting.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-fs-primary font-black mt-0.5">✓</span>
                <span>
                  <strong className="text-fs-ink">Verified Fiber & Work Desks:</strong> Guaranteed 100–500 Mbps connection, ergonomic chairs, and silence.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── 8. AIRBNB-STYLE VERIFIED GUEST COMMUNITY STORIES ── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-fs-border-subtle">
        <div className="text-center max-w-xl mx-auto mb-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fs-primary mb-2">
            Guest Stories · 4.92 Avg
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-fs-ink tracking-tight mb-2">
            From Hourly Guests
          </h2>
          <p className="text-xs sm:text-sm text-fs-muted font-medium">
            Verified experiences from airport transit passengers, pre-exam candidates, and traveling founders.
          </p>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2 no-scrollbar md:grid md:grid-cols-3 md:gap-6 md:mx-0 md:px-0 md:pb-0 md:overflow-visible">
          {VERIFIED_COMMUNITY_REVIEWS.map((rev) => (
            <div
              key={rev.author}
              className="w-[84vw] max-w-[320px] snap-start flex-shrink-0 md:w-auto md:max-w-none bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5 text-amber-500" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={13} className="fill-amber-500 text-amber-500" />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200 tabular-nums">
                    {rev.duration}
                  </span>
                </div>
                <p className="text-xs font-bold text-neutral-900">{rev.tag}</p>
                <p className="text-xs text-neutral-600 leading-relaxed font-medium">
                  "{rev.text}"
                </p>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-neutral-100">
                <div className="relative w-10 h-10 rounded-full overflow-hidden border border-neutral-200 flex-shrink-0">
                  <Image src={rev.avatar} alt={rev.author} fill className="object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-neutral-900 flex items-center gap-1 truncate">
                    {rev.author} <ShieldCheck size={13} className="text-neutral-900" />
                  </p>
                  <p className="text-[10px] text-neutral-500 font-semibold truncate">{rev.role}</p>
                  <p className="text-[10px] text-neutral-400 font-medium">{rev.location}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 9. FAQ ACCORDION ── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-t border-fs-border-subtle">
        <div className="text-center max-w-md mx-auto mb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fs-primary mb-2">
            Need to Know
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-fs-ink tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={item.question}
                className="bg-white border border-fs-border rounded-2xl overflow-hidden transition-all shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full text-left p-4 sm:p-5 font-bold text-xs sm:text-sm text-fs-ink flex items-center justify-between gap-4 cursor-pointer hover:bg-fs-surface"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    size={16}
                    className={cn("text-fs-muted transition-transform duration-200 flex-shrink-0", isOpen && "rotate-180 text-fs-primary")}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-4 sm:px-5 pb-5 text-xs text-fs-muted leading-relaxed font-medium border-t border-fs-border-subtle pt-3"
                    >
                      {item.answer}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 10. AIRBNB-STYLE "HOST WITH US" BANNER ── */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="bg-fs-ink text-white rounded-3xl p-6 sm:p-10 lg:p-12 relative overflow-hidden shadow-2xl">
          <div className="relative z-10 max-w-xl space-y-4">
            <span className="text-xs font-black uppercase tracking-wider text-fs-primary bg-fs-primary/15 px-3 py-1 rounded-full">
              For Hotel Owners & Operators
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              Turn 10 AM to 6 PM daylight vacancy into recurring revenue.
            </h2>
            <p className="text-xs sm:text-sm text-fs-border leading-relaxed font-medium">
              Join 500+ verified partner hotels across India. Monetize empty rooms before evening check-ins with zero disruption to overnight guests. Turnkey QR scanner hardware provided.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link href="/register?role=hotel_owner">
                <button className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-extrabold text-xs transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 cursor-pointer">
                  <span>List Your Property</span>
                  <ArrowRight size={14} />
                </button>
              </Link>
              <Link href="/#how-it-works">
                <button className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-transparent border border-white/25 text-white font-bold text-xs hover:bg-white/10 transition-all flex items-center justify-center cursor-pointer">
                  Learn How Daylight Monetization Works
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
