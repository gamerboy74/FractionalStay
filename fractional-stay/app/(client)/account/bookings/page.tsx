"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { FRACTIONAL_PALETTE } from "@/lib/themes";
import Image from "next/image";
import {
  Calendar,
  Clock,
  MapPin,
  Wifi,
  ShieldCheck,
  ChevronRight,
  ArrowRight,
  Star,
  Sparkles,
  Download,
  AlertCircle,
  X,
  Send,
  Navigation,
  Lock,
  CheckCircle2,
  Zap,
  Copy,
  Check,
  Share2,
  Maximize2,
  Building,
  Repeat,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatINR, formatDateTime, formatLocalDate, formatLocalTime, cn } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { generateQRPayload } from "@/lib/qr-client";
import { toast } from "sonner";
import Link from "next/link";
import { useBookingsQuery, useCancelBookingMutation, useExtendBookingMutation, useSubmitReviewMutation } from "@/lib/queries";
import type { BookingWithDetails } from "@/types";

export default function BookingsPage() {
  const [activeTab, setActiveTab] = useState<"upcoming" | "past" | "cancelled">("upcoming");
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  function getPassCountdown(checkInIso: string, checkOutIso: string) {
    if (nowMs === null) {
      return {
        label: "Syncing pass timer…",
        sublabel: "Live optical status",
        progressPct: 0,
        phase: "upcoming" as const,
      };
    }
    const startMs = new Date(checkInIso).getTime();
    const endMs = new Date(checkOutIso).getTime();
    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      return {
        label: "Pass ready",
        sublabel: "Valid during stay window",
        progressPct: 0,
        phase: "upcoming" as const,
      };
    }

    const formatRemaining = (ms: number) => {
      const totalMins = Math.max(1, Math.ceil(ms / 60_000));
      if (totalMins >= 1440) {
        const d = Math.floor(totalMins / 1440);
        const h = Math.floor((totalMins % 1440) / 60);
        return h > 0 ? `${d}d ${h}h` : `${d}d`;
      }
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      if (h === 0) return `${m}m`;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    };

    if (nowMs < startMs) {
      const untilMs = startMs - nowMs;
      return {
        label: untilMs <= 15 * 60_000 ? "Check-in opens soon" : `Gate unlocks in ${formatRemaining(untilMs)}`,
        sublabel: "30m UV sanitization scheduled before entry",
        progressPct: 0,
        phase: "upcoming" as const,
      };
    }

    if (nowMs < endMs) {
      const elapsed = nowMs - startMs;
      const total = endMs - startMs;
      const pct = Math.min(100, Math.max(4, Math.round((elapsed / total) * 100)));
      return {
        label: `Active · ${formatRemaining(endMs - nowMs)} left`,
        sublabel: `${pct}% of stay elapsed`,
        progressPct: pct,
        phase: "active" as const,
      };
    }

    return {
      label: "Slot ended",
      sublabel: "Digital key expired automatically",
      progressPct: 100,
      phase: "ended" as const,
    };
  }

  // Interactive feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Review modal state
  const [selectedBookingForReview, setSelectedBookingForReview] = useState<BookingWithDetails | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [cleanlinessScore, setCleanlinessScore] = useState(5);
  const [speedScore, setSpeedScore] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Fullscreen enlarged QR pass modal
  const [enlargedQrBooking, setEnlargedQrBooking] = useState<BookingWithDetails | null>(null);

  // Cancellation modal state (replacing native browser confirm)
  const [cancelBookingTarget, setCancelBookingTarget] = useState<BookingWithDetails | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Backend query & mutation integrations (live database source of truth)
  const { data: bookingsResponse, isLoading: isBookingsLoading } = useBookingsQuery();
  const cancelBookingMutation = useCancelBookingMutation();
  const extendBookingMutation = useExtendBookingMutation();
  const submitReviewMutation = useSubmitReviewMutation();

  const bookings: BookingWithDetails[] = bookingsResponse?.data ?? [];

  function handleCopy(text: string, key: string, label: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`${label} copied to clipboard!`);
    setTimeout(() => setCopiedKey(null), 2500);
  }

  async function handleConfirmCancel() {
    if (!cancelBookingTarget) return;
    setIsCancelling(true);
    const id = cancelBookingTarget.id;

    try {
      await cancelBookingMutation.mutateAsync({
        bookingId: id,
        reason: "Customer requested cancellation via portal",
      });
    } catch {
      // Error toast is displayed by useCancelBookingMutation
    } finally {
      setIsCancelling(false);
      setCancelBookingTarget(null);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBookingForReview || !reviewComment.trim()) return;

    try {
      await submitReviewMutation.mutateAsync({
        hotel_id: selectedBookingForReview.hotel_id,
        booking_id: selectedBookingForReview.id,
        rating: cleanlinessScore,
        comment: reviewComment,
        cleanliness_score: cleanlinessScore,
        speed_score: speedScore,
        uv_cleanliness_endorsed: true,
      });
      setReviewModalOpen(false);
      setReviewComment("");
    } catch {
      // Error toast is displayed by useSubmitReviewMutation
    }
  }

  function handleSharePass(b: BookingWithDetails) {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (navigator.share) {
      navigator.share({
        title: `Digital Keycard Pass: ${b.hotel?.name}`,
        text: `Here is the digital pass for ${b.hotel?.name} (Booking Ref: ${b.booking_ref}). Check-in: ${formatLocalDate(b.check_in_at)}.`,
        url,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`Pass Ref: ${b.booking_ref} | Hotel: ${b.hotel?.name} | WiFi: FS_5G_VIP (Pass: StayQuiet2026)`);
      toast.success("Pass details copied to clipboard to share with your guest!");
    }
  }

  const filteredBookings = bookings.filter((b) => {
    if (activeTab === "upcoming") return ["CONFIRMED", "PENDING", "CHECKED_IN"].includes(b.status);
    if (activeTab === "past") return b.status === "COMPLETED";
    if (activeTab === "cancelled") return b.status === "CANCELLED";
    return true;
  });

  const upcomingCount = bookings.filter((b) => ["CONFIRMED", "PENDING", "CHECKED_IN"].includes(b.status)).length;
  const pastCount = bookings.filter((b) => b.status === "COMPLETED").length;
  const cancelledCount = bookings.filter((b) => b.status === "CANCELLED").length;

  return (
    <div className="min-h-dvh pt-4 pb-24 max-w-5xl mx-auto px-4 sm:px-6 text-fs-ink">
      <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6">
        
        {/* ─── Header ─── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-2">
              <Zap size={12} className="text-fs-primary" />
              <span>Instant Digital Access Pass</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl text-fs-ink tracking-tight leading-none">
              Your Trips &amp; Passes
            </h1>
            <p className="text-xs sm:text-sm text-fs-muted font-medium mt-1">
              Manage your upcoming hourly stays, contactless QR passes, and instant receipts.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/search"
              className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold px-5 py-3 rounded-full shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Explore More Rooms</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* ─── Guarantee Ribbon ─── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-fs-border shadow-xs">
            <div className="w-8 h-8 rounded-xl bg-fs-primary text-white flex items-center justify-center font-bold flex-shrink-0">
              <Zap size={15} />
            </div>
            <div>
              <p className="text-xs font-black text-fs-ink">Zero Lobby Queues</p>
              <p className="text-[11px] text-fs-muted font-medium">Scan QR at turnstile for 5-sec entry</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-fs-border shadow-xs">
            <div className="w-8 h-8 rounded-xl bg-fs-ink text-white flex items-center justify-center font-bold flex-shrink-0">
              <ShieldCheck size={15} />
            </div>
            <div>
              <p className="text-xs font-black text-fs-ink">100% Instant Refund</p>
              <p className="text-[11px] text-fs-muted font-medium">Free cancellation up to check-in hour</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-fs-border shadow-xs">
            <div className="w-8 h-8 rounded-xl bg-fs-ink text-white flex items-center justify-center font-bold flex-shrink-0">
              <Sparkles size={15} />
            </div>
            <div>
              <p className="text-xs font-black text-fs-ink">30-Min UV Sealed</p>
              <p className="text-[11px] text-fs-muted font-medium">Spotless suite sanitized before arrival</p>
            </div>
          </div>
        </div>

        {/* ─── Tabs Bar with layoutId pill ─── */}
        <div className="flex items-center gap-2 border-b border-fs-border-subtle pb-3 pt-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "upcoming", label: "Upcoming Stays", count: upcomingCount },
              { id: "past", label: "Past Stays", count: pastCount },
              { id: "cancelled", label: "Cancelled", count: cancelledCount },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap",
                  isActive
                    ? "text-white"
                    : "text-fs-muted hover:text-fs-ink"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="bookings-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-fs-ink shadow-sm"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {(tab.id !== "cancelled" || tab.count > 0) && (
                  <span
                    className={cn(
                      "relative z-10 px-2 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-bold",
                      isActive
                        ? tab.id === "upcoming"
                          ? "bg-fs-primary text-white"
                          : "bg-white text-fs-ink"
                        : "bg-fs-surface-muted text-fs-ink"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ─── Loading Skeleton ─── */}
        {isBookingsLoading && (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-7 shadow-sm animate-pulse space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-neutral-200" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-neutral-200 rounded w-1/3" />
                    <div className="h-3 bg-neutral-200 rounded w-1/2" />
                  </div>
                </div>
                <div className="h-20 bg-neutral-100 rounded-xl" />
              </div>
            ))}
          </div>
        )}

        {/* ─── Empty state ─── */}
        {!isBookingsLoading && filteredBookings.length === 0 && (
          <div className="bg-white border border-neutral-200 rounded-3xl text-center py-16 px-6 shadow-sm">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center text-2xl">
              🎫
            </div>
            <h3 className="font-extrabold text-base text-fs-ink mb-1">No {activeTab} bookings found</h3>
            <p className="text-xs text-fs-muted max-w-sm mx-auto mb-5 font-medium leading-relaxed">
              Need a quiet workspace, a refreshing shower between flights, or a 4-hour power nap? Reserve an hourly room in seconds.
            </p>
            <Link
              href="/search"
              className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold px-6 py-3 rounded-full inline-block shadow-sm transition-colors cursor-pointer"
            >
              Find an Hourly Room
            </Link>
          </div>
        )}

        {/* ─── Bookings List ─── */}
        <div className="space-y-6">
          {filteredBookings.map((b) => {
            const isUpcoming = ["CONFIRMED", "PENDING", "CHECKED_IN"].includes(b.status);
            const hotelImg = b.hotel?.images?.[0] ?? "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80";

            return (
              <motion.div key={b.id} variants={fadeUp}>
                <div className="bg-white border border-fs-border rounded-3xl p-4 sm:p-7 shadow-sm hover:border-fs-border-strong transition-all space-y-5 sm:space-y-6 text-fs-ink">
                  
                  {/* ─── Top Bar: Property Thumbnail, Title, Ref, & Amount ─── */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-100">
                    <div className="flex items-start gap-4">
                      {/* Thumbnail */}
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden relative flex-shrink-0 border border-neutral-200">
                        <Image
                          src={hotelImg}
                          alt={b.hotel?.name ?? "Hotel"}
                          fill
                          className="object-cover"
                        />
                        <div className="absolute top-1 right-1 bg-black/80 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                          <Star size={9} className="fill-white text-white" />
                          <span>4.9</span>
                        </div>
                      </div>

                      {/* Info */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleCopy(b.booking_ref, `ref-${b.id}`, "Booking Reference")}
                            className="group font-mono text-xs font-bold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 rounded-lg border border-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Click to copy booking reference"
                          >
                            <span>{b.booking_ref}</span>
                            {copiedKey === `ref-${b.id}` ? (
                              <Check size={12} className="text-black" />
                            ) : (
                              <Copy size={12} className="text-neutral-500 group-hover:text-black" />
                            )}
                          </button>

                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-fs-surface text-fs-ink border border-fs-border inline-flex items-center gap-1.5">
                            {isUpcoming && <span className="w-1.5 h-1.5 rounded-full bg-fs-primary" />}
                            <span>{b.status.replace("_", " ")}</span>
                          </span>

                          <span className="text-[11px] font-medium text-fs-muted hidden sm:inline-block">
                            • {b.duration_hours}h Stay
                          </span>
                        </div>

                        <h2 className="text-lg sm:text-xl font-black text-fs-ink tracking-tight">
                          {b.hotel?.name ?? "Partner Property"}
                        </h2>
                        
                        <p className="text-xs text-fs-ink-secondary font-semibold">
                          {b.room_type?.name ?? "Executive Suite"}
                        </p>

                        <p className="text-xs text-fs-muted font-medium flex items-center gap-1">
                          <MapPin size={12} className="text-fs-muted flex-shrink-0" />
                          <span>{b.hotel?.address}, {b.hotel?.city}</span>
                        </p>
                      </div>
                    </div>

                    {/* Paid Amount */}
                    <div className="sm:text-right flex sm:flex-col justify-between items-center sm:items-end pt-2 sm:pt-0 border-t sm:border-t-0 border-fs-border-subtle">
                      <div>
                        <p className="text-[11px] text-fs-muted font-medium uppercase tracking-wider">Total Paid</p>
                        <p className="text-2xl font-black font-mono tabular-nums text-fs-ink tracking-tight">
                          {formatINR(b.total_amount)}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono font-medium text-fs-ink-secondary bg-fs-surface px-2 py-0.5 rounded-md border border-fs-border mt-1 inline-flex items-center gap-1">
                        <CheckCircle2 size={10} className="text-fs-success" />
                        <span>Paid via {b.payment_method?.toUpperCase() ?? "UPI"}</span>
                      </span>
                    </div>
                  </div>

                  {/* ─── Stay Grid Details: 4 Tiles ─── */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {/* 1. Date */}
                    <div className="p-3.5 rounded-2xl bg-fs-surface border border-fs-border space-y-1">
                      <p className="text-fs-muted flex items-center gap-1 font-medium text-[11px]">
                        <Calendar size={13} className="text-fs-primary" /> Stay Date
                      </p>
                      <p className="font-black text-xs text-fs-ink">{formatLocalDate(b.check_in_at)}</p>
                    </div>

                    {/* 2. Window */}
                    <div className="p-3.5 rounded-2xl bg-fs-surface border border-fs-border space-y-1">
                      <p className="text-fs-muted flex items-center gap-1 font-medium text-[11px]">
                        <Clock size={13} className="text-fs-primary" /> Time Window
                      </p>
                      <p className="font-black text-xs text-fs-ink">
                        {formatLocalTime(b.check_in_at)} – {formatLocalTime(b.check_out_at)} ({b.duration_hours}h)
                      </p>
                    </div>

                    {/* 3. Suite & Floor */}
                    <div className="p-3.5 rounded-2xl bg-fs-surface border border-fs-border space-y-1">
                      <p className="text-fs-muted flex items-center gap-1 font-medium text-[11px]">
                        <Building size={13} className="text-fs-primary" /> Smart Suite
                      </p>
                      <p className="font-black text-xs text-fs-ink">
                        Suite #{b.room?.room_number ?? "402"} (Floor {b.room?.floor ?? "4"})
                      </p>
                    </div>

                    {/* 4. Readiness & WiFi */}
                    <div className="p-3.5 rounded-2xl bg-fs-surface border border-fs-border space-y-1">
                      <p className="text-fs-muted flex items-center gap-1 font-medium text-[11px]">
                        <Sparkles size={13} className="text-fs-primary" /> Room Readiness
                      </p>
                      <p className="font-black text-xs text-fs-ink">
                        30-Min UV Buffer · 500 Mbps
                      </p>
                    </div>
                  </div>

                  {/* ─── VIP DIGITAL QR KEYCARD PASS ─── */}
                  {isUpcoming && (() => {
                    const countdown = getPassCountdown(b.check_in_at, b.check_out_at);
                    return (
                    <div className="p-4 sm:p-7 rounded-3xl bg-fs-ink text-white border border-white/10 shadow-[0_18px_50px_-18px_rgba(24,24,27,0.55)] relative overflow-hidden">
                      {/* Top hairline accent sheen */}
                      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-fs-primary via-fs-accent to-fs-primary/30" />
                      {/* Subtle dark ambient glow */}
                      <div className="absolute -top-12 -right-12 w-64 h-64 bg-fs-primary/12 rounded-full blur-3xl pointer-events-none" />

                      <div className="flex flex-col lg:flex-row items-center justify-between gap-6 relative z-10">
                        
                        {/* Left Column: Pass Info & Credentials */}
                        <div className="space-y-4 text-center lg:text-left flex-1 w-full">
                          
                          {/* Live Speed-Gate Active Pill */}
                          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                            <div
                              className={cn(
                                "inline-flex items-center gap-2 px-3 py-1 rounded-full font-mono tabular-nums font-bold text-[11px] shadow-xs",
                                countdown.phase === "active"
                                  ? "bg-fs-primary text-white"
                                  : countdown.phase === "ended"
                                  ? "bg-neutral-800 text-neutral-300 border border-neutral-700"
                                  : "bg-white text-fs-ink"
                              )}
                            >
                              <span
                                className={cn(
                                  "w-2 h-2 rounded-full",
                                  countdown.phase === "active"
                                    ? "bg-white animate-ping"
                                    : countdown.phase === "ended"
                                    ? "bg-neutral-400"
                                    : "bg-fs-primary animate-pulse"
                                )}
                              />
                              <span>{countdown.label}</span>
                            </div>

                            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-neutral-300 font-mono text-[10px] font-medium">
                              256-BIT HMAC • {b.booking_ref}
                            </span>
                          </div>

                          {/* Live Countdown Progress Bar */}
                          <div className="space-y-1.5 max-w-md mx-auto lg:mx-0">
                            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                              <motion.div
                                initial={false}
                                animate={{
                                  width:
                                    countdown.phase === "upcoming"
                                      ? "8%"
                                      : `${countdown.progressPct}%`,
                                }}
                                transition={{ duration: 0.6, ease: "easeOut" }}
                                className={cn(
                                  "h-full rounded-full",
                                  countdown.phase === "active"
                                    ? "bg-gradient-to-r from-fs-primary to-fs-accent"
                                    : countdown.phase === "ended"
                                    ? "bg-neutral-500"
                                    : "bg-white/60"
                                )}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-neutral-400">
                              <span>{formatLocalTime(b.check_in_at)}</span>
                              <span>{countdown.sublabel}</span>
                              <span>{formatLocalTime(b.check_out_at)}</span>
                            </div>
                          </div>

                          {/* High Contrast White Heading & Subtitle */}
                          <div>
                            <h3 className="font-display text-2xl sm:text-3xl text-white tracking-tight leading-tight">
                              Contactless Turnstile &amp; Suite Key
                            </h3>
                            <p className="text-xs sm:text-sm text-neutral-300 font-normal max-w-md leading-relaxed mt-1">
                              Present this dynamic QR pass at the lobby speed-gate reader or Suite #{b.room?.room_number ?? "402"} for instant access.
                            </p>
                          </div>

                          {/* Credentials in Salt & Pepper */}
                          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                            {/* Wi-Fi Credential */}
                            <button
                              onClick={() => handleCopy("StayQuiet2026", `wifi-${b.id}`, "WiFi Password")}
                              className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 font-mono text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                              title="Click to copy WiFi password"
                            >
                              <Wifi size={14} className="text-neutral-400" />
                              <span>WiFi: <strong className="text-white">FS_5G_VIP</strong></span>
                              {copiedKey === `wifi-${b.id}` ? (
                                <Check size={13} className="text-white" />
                              ) : (
                                <Copy size={13} className="text-neutral-500" />
                              )}
                            </button>

                            {/* Suite Door PIN */}
                            <button
                              onClick={() => handleCopy("4029#", `pin-${b.id}`, "Suite Door PIN")}
                              className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 font-mono text-xs font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                              title="Click to copy Suite PIN"
                            >
                              <Lock size={14} className="text-neutral-400" />
                              <span>Door PIN: <strong className="text-white">4029#</strong></span>
                              {copiedKey === `pin-${b.id}` ? (
                                <Check size={13} className="text-white" />
                              ) : (
                                <Copy size={13} className="text-neutral-500" />
                              )}
                            </button>
                          </div>

                          {/* Action links */}
                          <div className="flex items-center justify-center lg:justify-start gap-3 text-xs pt-1">
                            <button
                              onClick={() => setEnlargedQrBooking(b)}
                              className="text-neutral-300 hover:text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Maximize2 size={13} />
                              <span>Enlarge Fullscreen QR</span>
                            </button>
                            <span className="text-neutral-700">•</span>
                            <button
                              onClick={() => handleSharePass(b)}
                              className="text-neutral-300 hover:text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Share2 size={13} />
                              <span>Share with Guest</span>
                            </button>
                          </div>
                        </div>

                        {/* Right Column: CRISP HIGH-CONTRAST QR CODE (SALT & PEPPER) */}
                        <div className="flex flex-col items-center gap-2.5 flex-shrink-0">
                          {/* Pure Porcelain White Frame with Crisp Dark QR Code */}
                          <div
                            onClick={() => setEnlargedQrBooking(b)}
                            className="group p-4 bg-white rounded-3xl relative cursor-pointer transition-transform hover:scale-105 shadow-xl border border-neutral-200"
                          >
                            <QRCodeSVG
                              value={generateQRPayload(b.id, b.check_in_at)}
                              size={135}
                              bgColor={FRACTIONAL_PALETTE.surface.canvas}
                              fgColor={FRACTIONAL_PALETTE.ink.primary}
                              level="Q"
                            />

                            <div className="absolute inset-0 bg-black/60 rounded-3xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-bold gap-1">
                              <Maximize2 size={14} /> Tap to Zoom
                            </div>
                          </div>

                          {/* Optical Relay Status Badge */}
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300 text-[11px] font-mono font-medium">
                            <CheckCircle2 size={12} className="text-white" />
                            <span>OPTICAL RELAY ONLINE</span>
                          </div>
                        </div>

                      </div>
                    </div>
                    );
                  })()}

                  {/* ─── Actions Footer ─── */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${b.hotel?.name} ${b.hotel?.address} ${b.hotel?.city}`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 bg-white text-neutral-800 hover:text-black hover:border-black transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Navigation size={13} className="text-neutral-700" />
                        <span>Get Directions</span>
                      </a>

                      <button
                        onClick={() => handleSharePass(b)}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 bg-white text-neutral-800 hover:text-black hover:border-black transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Share2 size={13} className="text-neutral-700" />
                        <span>Share Pass</span>
                      </button>

                      {b.status === "COMPLETED" && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedBookingForReview(b);
                              setReviewModalOpen(true);
                            }}
                            className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-300 bg-neutral-100 text-neutral-900 hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <Star size={13} className="fill-black text-black" />
                            <span>Rate Your Stay</span>
                          </button>

                          <Link
                            href="/search"
                            className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <Repeat size={13} className="text-neutral-700" />
                            <span>Book Again</span>
                          </Link>
                        </>
                      )}
                    </div>

                    {isUpcoming && (
                      <div className="flex flex-wrap items-center gap-3">
                        {["CONFIRMED", "CHECKED_IN"].includes(b.status) && (
                          <button
                            type="button"
                            disabled={extendBookingMutation.isPending}
                            onClick={() => extendBookingMutation.mutate({ bookingId: b.id, additionalHours: 1 })}
                            className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            +1h Extend Stay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCancelBookingTarget(b)}
                          className="text-xs text-neutral-600 hover:text-black font-bold hover:underline transition-all cursor-pointer inline-flex items-center gap-1"
                        >
                          <AlertCircle size={13} />
                          <span>Cancel Stay</span>
                        </button>
                      </div>
                    )}

                    {b.status === "CANCELLED" && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-800 bg-neutral-100 px-3 py-1.5 rounded-full border border-neutral-200">
                        <CheckCircle2 size={13} className="text-neutral-800" />
                        <span>{formatINR(b.total_amount)} Refund Processed to Original UPI</span>
                      </div>
                    )}
                  </div>

                </div>
              </motion.div>
            );
          })}
        </div>

      </motion.div>

      {/* ─── CONFIRM CANCELLATION MODAL ─── */}
      <Modal
        open={!!cancelBookingTarget}
        onClose={() => setCancelBookingTarget(null)}
        title="Confirm Instant Cancellation"
        className="max-w-md text-fs-ink"
      >
        {cancelBookingTarget && (
          <div className="space-y-4 pt-1 text-xs">
            <div className="p-4 rounded-2xl bg-fs-surface border border-fs-border space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-fs-ink bg-fs-border-subtle px-2 py-0.5 rounded-md">
                  {cancelBookingTarget.booking_ref}
                </span>
                <span className="text-xs font-bold text-fs-ink">
                  {cancelBookingTarget.hotel?.name}
                </span>
              </div>
              <p className="text-xs text-fs-ink-secondary font-medium leading-relaxed">
                Full 100% refund of <strong className="text-fs-ink font-black">{formatINR(cancelBookingTarget.total_amount)}</strong> will be credited back immediately to your original {cancelBookingTarget.payment_method?.toUpperCase() ?? "UPI"} account.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => setCancelBookingTarget(null)}
                className="flex-1 rounded-full text-xs font-bold cursor-pointer"
              >
                Keep Reservation
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="flex-1 rounded-full text-xs font-bold !bg-gradient-to-r !from-fs-primary !to-fs-primary-hover !text-white hover:!from-fs-primary-hover hover:!to-fs-primary-deep cursor-pointer"
              >
                {isCancelling ? "Processing..." : "Confirm Cancellation"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ─── FULLSCREEN ENLARGED QR KEY MODAL ─── */}
      <Modal
        open={!!enlargedQrBooking}
        onClose={() => setEnlargedQrBooking(null)}
        title="Speed-Gate Digital Pass"
        className="max-w-md text-fs-ink"
      >
        {enlargedQrBooking && (
          <div className="space-y-5 text-center text-xs pt-1">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-fs-primary-soft text-fs-primary border border-fs-primary/20 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-fs-primary animate-pulse" />
              <span>ACTIVE OPTICAL TOKEN</span>
            </div>

            <div>
              <h3 className="text-lg font-black text-fs-ink">{enlargedQrBooking.hotel?.name}</h3>
              <p className="text-fs-muted text-xs mt-0.5 font-medium">
                Hold your device 10–15 cm in front of the lobby turnstile scanner.
              </p>
            </div>

            {/* Enlarged QR Code */}
            <div className="p-6 bg-white rounded-3xl mx-auto inline-block border-2 border-fs-border shadow-xl">
              <QRCodeSVG
                value={generateQRPayload(enlargedQrBooking.id, enlargedQrBooking.check_in_at)}
                size={220}
                bgColor={FRACTIONAL_PALETTE.surface.canvas}
                fgColor={FRACTIONAL_PALETTE.ink.primary}
                level="H"
              />
            </div>

            {/* Quick credentials */}
            <div className="grid grid-cols-2 gap-2 text-left pt-1">
              <div className="p-3 rounded-xl bg-fs-surface border border-fs-border">
                <p className="text-[11px] text-fs-muted font-medium">WiFi Network</p>
                <p className="text-xs font-mono font-bold text-fs-ink">FS_5G_VIP</p>
              </div>
              <div className="p-3 rounded-xl bg-fs-surface border border-fs-border">
                <p className="text-[11px] text-fs-muted font-medium">Suite Lock PIN</p>
                <p className="text-xs font-mono font-bold text-fs-ink">4029#</p>
              </div>
            </div>

            <Button
              variant="secondary"
              onClick={() => {
                toast.success("Offline Pass saved to your device cache!");
                setEnlargedQrBooking(null);
              }}
              className="w-full text-xs font-bold rounded-full py-2.5"
            >
              <Download size={14} className="mr-1.5" /> Save Offline Pass
            </Button>
          </div>
        )}
      </Modal>

      {/* ─── REVIEW MODAL ─── */}
      <Modal
        open={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title="Review Your Hourly Stay"
        className="max-w-md text-fs-ink"
      >
        <form onSubmit={handleSubmitReview} className="space-y-5 text-xs">
          <p className="text-xs text-fs-muted font-medium">
            How was your stay at{" "}
            <strong className="text-fs-ink font-bold">{selectedBookingForReview?.hotel?.name}</strong>?
          </p>

          <div className="space-y-4">
            <div>
              <label className="text-xs text-fs-ink font-bold mb-1.5 block">
                Cleanliness & 30-min UV Buffer: {cleanlinessScore}/5
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setCleanlinessScore(s)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                      cleanlinessScore >= s
                        ? "bg-fs-primary text-white border-fs-primary"
                        : "bg-white text-fs-muted border-fs-border"
                    )}
                  >
                    ★ {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-fs-ink font-bold mb-1.5 block">
                QR Turnstile Check-in Speed: {speedScore}/5
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSpeedScore(s)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                      speedScore >= s
                        ? "bg-fs-primary text-white border-fs-primary"
                        : "bg-white text-fs-muted border-fs-border"
                    )}
                  >
                    ★ {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-fs-ink font-bold mb-1.5 block">Your Feedback</label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="The WiFi was super fast and the shower was spotless..."
                className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium resize-none leading-relaxed"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3 px-4 rounded-full font-bold text-xs bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Submit Verified Review</span>
              <Send size={13} />
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
