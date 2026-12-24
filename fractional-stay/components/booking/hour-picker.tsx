"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  Calendar,
  Users,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Sparkles,
  Zap,
  ShieldCheck,
  Plus,
  Minus,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useBookingStore } from "@/stores/booking-store";
import { formatINR, formatDuration, buildCheckInAt, buildCheckOutAt, clamp, cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Hotel, RoomType, Addon } from "@/types";

// Curated standard hourly slots (clean, not overwhelming)
const CURATED_TIME_SLOTS = [
  { label: "09:00 AM", value: "09:00", period: "Morning" },
  { label: "10:30 AM", value: "10:30", period: "Morning" },
  { label: "12:00 PM", value: "12:00", period: "Midday" },
  { label: "01:30 PM", value: "13:30", period: "Midday" },
  { label: "03:00 PM", value: "15:00", period: "Afternoon" },
  { label: "04:30 PM", value: "16:30", period: "Afternoon" },
  { label: "06:00 PM", value: "18:00", period: "Evening" },
  { label: "08:00 PM", value: "20:00", period: "Evening" },
];

const DURATION_PACKAGES = [
  { hours: 2, label: "2h", tag: "Power Rest" },
  { hours: 4, label: "4h", tag: "Focus Work", popular: true },
  { hours: 6, label: "6h", tag: "Transit Layover" },
  { hours: 8, label: "8h", tag: "Full Day Pass" },
];

interface Props {
  hotel: Hotel;
  roomType: RoomType;
  addons: Addon[];
  initialDate?: string;
  initialTime?: string;
  initialDuration?: number;
}

export function HourPicker({
  hotel,
  roomType,
  addons,
  initialDate,
  initialTime,
  initialDuration,
}: Props) {
  const router = useRouter();
  const store = useBookingStore();

  const today = new Date().toLocaleDateString("en-CA");
  const [date, setDate] = useState(initialDate && initialDate.trim() ? initialDate.trim() : today);
  const [time, setTime] = useState(initialTime && initialTime.trim() ? initialTime.trim() : "10:30");
  const [duration, setDuration] = useState(
    clamp(initialDuration ?? (roomType.min_hours > 2 ? roomType.min_hours : 4), roomType.min_hours, roomType.max_hours)
  );
  const [showCustomTime, setShowCustomTime] = useState(false);
  const [guests, setGuests] = useState(1);
  const [availability, setAvail] = useState<{ available: boolean; message?: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const checkInIso = buildCheckInAt(date, time);
  const checkOutIso = buildCheckOutAt(checkInIso, duration);
  const subtotal = roomType.base_hourly_rate * duration;

  // Parse start time into decimal hours (0..24) for the 24h timeline bar
  function parseStartHours(tStr: string): number {
    if (!tStr) return 10.5;
    const ampmMatch = tStr.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i);
    if (ampmMatch) {
      let h = Number(ampmMatch[1]) % 12;
      const m = Number(ampmMatch[2]) || 0;
      if (ampmMatch[3].toUpperCase() === "PM") h += 12;
      return clamp(h + m / 60, 0, 23.5);
    }
    const parts = tStr.split(":");
    const h = Number(parts[0]);
    const m = Number(parts[1]) || 0;
    if (isNaN(h)) return 10.5;
    return clamp(h + m / 60, 0, 23.5);
  }

  const startHourDecimal = parseStartHours(time);
  const endHourDecimal = startHourDecimal + duration;
  const staysWrapsMidnight = endHourDecimal > 24;
  const visibleStayStartPct = (startHourDecimal / 24) * 100;
  const visibleStayWidthPct = ((Math.min(endHourDecimal, 24) - startHourDecimal) / 24) * 100;
  const uvBufferStartHour = Math.min(endHourDecimal, 24);
  const uvBufferWidthPct =
    !staysWrapsMidnight && endHourDecimal < 24
      ? (Math.min(0.5, 24 - uvBufferStartHour) / 24) * 100
      : 0;
  const uvBufferLeftPct = (uvBufferStartHour / 24) * 100;

  function handleTimelineClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const snappedHalfHour = clamp(Math.round(ratio * 48) / 2, 0, 23.5);
    const hh = Math.floor(snappedHalfHour);
    const mm = Math.round((snappedHalfHour - hh) * 60);
    setTime(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  }

  // Format human readable check-in / check-out
  function formatHumanTime(tStr: string) {
    if (!tStr) return "10:30 AM";
    if (tStr.includes("AM") || tStr.includes("PM")) return tStr;
    const parts = tStr.split(":");
    const h = Number(parts[0]) || 10;
    const m = Number(parts[1]) || 0;
    const ampm = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${m < 10 ? "0" + m : m} ${ampm}`;
  }

  const checkInDisplay = formatHumanTime(time);
  const checkOutDateObj = new Date(checkOutIso);
  const checkOutDisplay = !isNaN(checkOutDateObj.getTime())
    ? checkOutDateObj.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : "02:30 PM";

  // Check availability
  useEffect(() => {
    if (!date || !time) return;
    const ctrl = new AbortController();
    setChecking(true);
    setAvail(null);

    fetch(
      `/api/availability?room_type_id=${roomType.id}&check_in_at=${encodeURIComponent(
        checkInIso
      )}&check_out_at=${encodeURIComponent(checkOutIso)}`,
      { signal: ctrl.signal }
    )
      .then((r) => r.json())
      .then((d) => setAvail(d))
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setAvail({ available: false, message: "Could not verify room availability. Try again." });
        }
      })
      .finally(() => setChecking(false));

    return () => ctrl.abort();
  }, [date, time, duration, roomType.id]);

  function handleBook() {
    store.setHotelContext({
      hotel_id: hotel.id,
      hotel_name: hotel.name,
      room_type_id: roomType.id,
      room_type_name: roomType.name,
      room_image: roomType.images[0] ?? hotel.images[0] ?? "",
      base_hourly_rate: roomType.base_hourly_rate,
      min_hours: roomType.min_hours,
      max_hours: roomType.max_hours,
    });
    store.setDate(date);
    store.setCheckInTime(time);
    store.setDurationHours(duration);
    store.setGuestsCount(guests);
    router.push(`/hotels/${hotel.id}/book`);
  }

  return (
    <div className="space-y-5 border border-fs-border shadow-xl relative overflow-hidden bg-white rounded-3xl p-4 sm:p-6 text-fs-ink">
      {/* Airbnb Rausch top highlight bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-fs-primary to-fs-primary-hover" />

      {/* Header with Rate */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-fs-muted">Selected Suite</span>
          <h3 className="font-extrabold text-base text-fs-ink leading-tight">{roomType.name}</h3>
        </div>
        <div className="text-right">
          <span className="text-xl font-black font-mono tabular-nums text-fs-ink">
            {formatINR(roomType.base_hourly_rate)}
          </span>
          <span className="text-xs text-fs-muted font-medium">/hr</span>
        </div>
      </div>

      <hr className="border-fs-border-subtle" />

      {/* 1. Date Selector */}
      <div>
        <label className="text-xs text-fs-muted mb-1.5 flex items-center justify-between font-semibold">
          <span className="flex items-center gap-1.5 text-fs-ink">
            <Calendar size={13} className="text-fs-primary" /> Stay Date
          </span>
          <span className="text-[11px] text-fs-ink font-bold">Same-day access</span>
        </label>
        <input
          type="date"
          min={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full text-xs py-2.5 px-3 font-semibold border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all"
        />
      </div>

      {/* 2. Curated Time Slots */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs text-fs-ink font-semibold flex items-center gap-1.5">
            <Clock size={13} className="text-fs-primary" /> Check-in Slot
          </label>
          <button
            type="button"
            onClick={() => setShowCustomTime(!showCustomTime)}
            className="text-[11px] font-bold text-fs-muted hover:text-fs-ink underline cursor-pointer"
          >
            {showCustomTime ? "Show standard slots" : "Custom time"}
          </button>
        </div>

        {showCustomTime ? (
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full text-xs py-2 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all"
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {CURATED_TIME_SLOTS.map((slot) => {
              const isSelected = time === slot.value;
              return (
                <button
                  key={slot.value}
                  type="button"
                  onClick={() => setTime(slot.value)}
                  className={cn(
                    "py-2 px-1 text-[11px] font-bold rounded-xl border text-center transition-all cursor-pointer",
                    isSelected
                      ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                      : "bg-white border-fs-border text-fs-ink-secondary hover:text-fs-ink hover:border-fs-ink"
                  )}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Purposeful Duration Packages & Stepper */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs text-fs-ink font-semibold">
            Stay Duration · <span className="text-fs-ink font-black">{duration} hours</span>
          </label>
          {/* Stepper +/- */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Decrease stay duration"
              onClick={() => setDuration((p) => Math.max(roomType.min_hours, p - 1))}
              className="p-1 rounded-md text-fs-ink border border-fs-border hover:bg-fs-surface cursor-pointer"
              disabled={duration <= roomType.min_hours}
            >
              <Minus size={12} />
            </button>
            <span className="text-xs font-mono font-bold w-5 text-center text-fs-ink">{duration}h</span>
            <button
              type="button"
              aria-label="Increase stay duration"
              onClick={() => setDuration((p) => Math.min(roomType.max_hours, p + 1))}
              className="p-1 rounded-md text-fs-ink border border-fs-border hover:bg-fs-surface cursor-pointer"
              disabled={duration >= roomType.max_hours}
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* Curated Package Buttons */}
        <div className="grid grid-cols-2 gap-2">
          {DURATION_PACKAGES.filter((p) => p.hours >= roomType.min_hours && p.hours <= roomType.max_hours).map((pkg) => {
            const isSelected = duration === pkg.hours;
            return (
              <button
                key={pkg.hours}
                type="button"
                onClick={() => setDuration(pkg.hours)}
                className={cn(
                  "p-2.5 rounded-xl border text-left transition-all relative overflow-hidden cursor-pointer",
                  isSelected
                    ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                    : "bg-white border-fs-border text-fs-ink-secondary hover:border-fs-ink hover:text-fs-ink"
                )}
              >
                <div className="flex items-baseline justify-between">
                  <span className={cn("text-xs font-bold", isSelected ? "text-white" : "text-fs-ink")}>
                    {pkg.hours} Hours
                  </span>
                  {pkg.popular && (
                    <span
                      className={cn(
                        "text-[9px] px-1.5 py-0.5 rounded-full font-extrabold uppercase",
                        isSelected ? "bg-fs-primary text-white" : "bg-fs-primary-soft text-fs-primary"
                      )}
                    >
                      Popular
                    </span>
                  )}
                </div>
                <p className={cn("text-[10px] truncate", isSelected ? "text-fs-border" : "text-fs-muted")}>
                  {pkg.tag}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Interactive 24h Slot Timeline */}
      <div className="p-3.5 rounded-2xl bg-fs-surface border border-fs-border space-y-3">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-fs-ink tracking-tight">24h Slot Timeline</span>
          <span className="font-mono tabular-nums text-fs-muted">
            {checkInDisplay} → {checkOutDisplay}
            {staysWrapsMidnight ? " (+1d)" : ""}
          </span>
        </div>

        {/* Clickable horizontal timeline bar */}
        <div className="space-y-1.5">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Select check-in time on 24-hour timeline"
            aria-valuemin={0}
            aria-valuemax={23.5}
            aria-valuenow={startHourDecimal}
            onClick={handleTimelineClick}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = clamp(startHourDecimal + 0.5, 0, 23.5);
                const hh = Math.floor(next);
                const mm = Math.round((next - hh) * 60);
                setTime(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                const prev = clamp(startHourDecimal - 0.5, 0, 23.5);
                const hh = Math.floor(prev);
                const mm = Math.round((prev - hh) * 60);
                setTime(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
              }
            }}
            className="relative h-8 w-full rounded-xl bg-white border border-fs-border overflow-hidden cursor-pointer focus:outline-none focus:ring-2 focus:ring-fs-primary/40"
            title="Click anywhere to move your check-in slot"
          >
            {/* Subtle hour grid ticks */}
            {[6, 9, 12, 15, 18, 21].map((hr) => (
              <div
                key={hr}
                className="absolute top-0 bottom-0 w-px bg-fs-border-subtle pointer-events-none"
                style={{ left: `${(hr / 24) * 100}%` }}
              />
            ))}

            {/* Active stay block */}
            <motion.div
              initial={false}
              animate={{
                left: `${visibleStayStartPct}%`,
                width: `${visibleStayWidthPct}%`,
              }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="absolute top-1 bottom-1 rounded-lg bg-gradient-to-r from-fs-primary to-fs-primary-hover shadow-[0_2px_8px_rgba(232,54,99,0.3)] flex items-center justify-center overflow-hidden pointer-events-none"
            >
              {visibleStayWidthPct >= 14 && (
                <span className="text-[9px] font-mono font-bold tabular-nums text-white tracking-tight px-1 truncate">
                  {duration}h
                </span>
              )}
            </motion.div>

            {/* Striped 30m UV sanitization buffer after checkout */}
            {uvBufferWidthPct > 0 && (
              <motion.div
                initial={false}
                animate={{
                  left: `${uvBufferLeftPct}%`,
                  width: `${uvBufferWidthPct}%`,
                }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="absolute top-1 bottom-1 rounded-r-md border border-fs-border-strong pointer-events-none"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(45deg, #F3EFF1, #F3EFF1 3px, #E6DFE2 3px, #E6DFE2 6px)",
                }}
              />
            )}
          </div>

          {/* Axis labels */}
          <div className="flex justify-between text-[9px] font-mono tabular-nums text-fs-muted px-0.5 select-none">
            <span>12A</span>
            <span>6A</span>
            <span>12P</span>
            <span>6P</span>
            <span>12A</span>
          </div>
        </div>

        {/* Legend & UV note */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-fs-border-subtle text-[10px]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-fs-ink font-semibold">
              <span className="w-2.5 h-2.5 rounded-sm bg-fs-primary inline-block" />
              Your stay
            </span>
            <span className="inline-flex items-center gap-1.5 text-fs-muted font-medium">
              <span
                className="w-2.5 h-2.5 rounded-sm border border-fs-border-strong inline-block"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(45deg, #F3EFF1, #F3EFF1 2px, #E6DFE2 2px, #E6DFE2 4px)",
                }}
              />
              30m UV buffer
            </span>
          </div>
          <span className="text-fs-success font-semibold inline-flex items-center gap-1">
            <ShieldCheck size={11} /> Sealed
          </span>
        </div>
      </div>

      {/* Guests Selector */}
      <div>
        <label className="text-xs text-fs-muted mb-1.5 flex items-center gap-1.5 font-semibold">
          <Users size={12} className="text-fs-ink" /> Guests (max {roomType.capacity})
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Decrease guests"
            className="p-1.5 border border-fs-border rounded-lg text-fs-ink hover:bg-fs-surface transition-colors cursor-pointer"
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
          >
            <ChevronDown size={14} />
          </button>
          <span className="font-bold text-xs w-6 text-center text-fs-ink">{guests}</span>
          <button
            type="button"
            aria-label="Increase guests"
            className="p-1.5 border border-fs-border rounded-lg text-fs-ink hover:bg-fs-surface transition-colors cursor-pointer"
            onClick={() => setGuests((g) => Math.min(roomType.capacity, g + 1))}
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      {/* Price breakdown */}
      <div className="space-y-1.5 text-xs pt-1 border-t border-fs-border">
        <div className="flex justify-between text-fs-muted">
          <span className="font-mono tabular-nums">
            {formatINR(roomType.base_hourly_rate)} × {duration}h stay
          </span>
          <span className="font-semibold font-mono tabular-nums text-fs-ink">{formatINR(subtotal)}</span>
        </div>
        <div className="flex justify-between items-baseline pt-1">
          <span className="text-xs font-bold text-fs-ink">Subtotal</span>
          <span className="text-lg font-black font-mono tabular-nums text-fs-ink">{formatINR(subtotal)}</span>
        </div>
      </div>

      {availability && !availability.available && (
        <div className="p-2.5 rounded-xl bg-fs-primary-soft border border-fs-danger/25 text-fs-danger text-xs font-semibold">
          {availability.message || "No rooms available for this time window. Please pick another slot."}
        </div>
      )}

      {/* Book CTA in Airbnb Rausch Gradient */}
      <button
        type="button"
        onClick={handleBook}
        disabled={checking || availability?.available === false}
        className="w-full py-3.5 px-4 rounded-xl font-black text-sm bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white shadow-[0_4px_14px_rgba(232,54,99,0.28)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span>{checking ? "Checking Slot..." : availability?.available === false ? "Slot Unavailable" : "Reserve Stay Slot"}</span>
        <ArrowRight size={16} />
      </button>

      <p className="text-center text-[10px] text-fs-muted font-medium">
        Free cancellation up to 1 hour before check-in with 100% instant refund.
      </p>
    </div>
  );
}
