"use client";
import { formatINR, formatLocalTime, formatLocalDate, buildCheckInAt, buildCheckOutAt } from "@/lib/utils";
import { GlassCard } from "@/components/ui/glass-card";
import { Calendar, Clock, Users } from "lucide-react";

interface BookingSummaryProps {
  hotelName: string;
  roomTypeName: string;
  date: string;
  checkInTime: string;
  durationHours: number;
  guestsCount: number;
  baseHourlyRate: number;
  addonTotal?: number;
}

export function BookingSummary({
  hotelName, roomTypeName, date, checkInTime, durationHours, guestsCount,
  baseHourlyRate, addonTotal = 0,
}: BookingSummaryProps) {
  const checkInIso  = buildCheckInAt(date, checkInTime);
  const checkOutIso = buildCheckOutAt(checkInIso, durationHours);
  const subtotal    = baseHourlyRate * durationHours;
  const total       = subtotal + addonTotal;

  return (
    <GlassCard padding="md" className="space-y-4 text-sm">
      <div>
        <p className="font-semibold">{hotelName}</p>
        <p className="text-[var(--color-text-muted)]">{roomTypeName}</p>
      </div>
      <hr className="divider" />
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
          <Calendar size={13} />
          <span>{formatLocalDate(checkInIso)}</span>
        </div>
        <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
          <Clock size={13} />
          <span>{formatLocalTime(checkInIso)} – {formatLocalTime(checkOutIso)}</span>
        </div>
        <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
          <Users size={13} />
          <span>{guestsCount} guest{guestsCount > 1 ? "s" : ""}</span>
        </div>
      </div>
      <hr className="divider" />
      <div className="space-y-1.5">
        <div className="flex justify-between text-[var(--color-text-secondary)]">
          <span>{formatINR(baseHourlyRate)} × {durationHours}h</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        {addonTotal > 0 && (
          <div className="flex justify-between text-[var(--color-text-secondary)]">
            <span>Add-ons</span>
            <span>{formatINR(addonTotal)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span className="gradient-text">{formatINR(total)}</span>
        </div>
      </div>
    </GlassCard>
  );
}
