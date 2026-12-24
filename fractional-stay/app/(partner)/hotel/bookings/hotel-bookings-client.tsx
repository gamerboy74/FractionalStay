"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { formatINR, formatDateTime } from "@/lib/utils";
import { Search, Calendar } from "lucide-react";
import { toast } from "sonner";
import { useHotelBookings } from "@/lib/hooks/use-hotel-partner";
import { useQueryClient } from "@tanstack/react-query";
import { hotelKeys } from "@/lib/hooks/use-hotel-partner";

const STATUS_OPTIONS = ["all", "PENDING", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED"];

export function HotelBookingsClient() {
  const { data: bookingRes, isLoading } = useHotelBookings(1, 50);
  const queryClient = useQueryClient();

  const bookingsList: any[] = Array.isArray(bookingRes)
    ? bookingRes
    : (bookingRes?.data || []);

  const [search, setSearch]     = useState("");
  const [status, setStatus]     = useState("all");
  const [loading, setLoading]   = useState<string | null>(null);

  async function updateStatus(bookingId: string, newStatus: string) {
    setLoading(bookingId);
    try {
      const res = await fetch("/api/hotel/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Booking marked as ${newStatus}`);
        queryClient.invalidateQueries({ queryKey: hotelKeys.bookings(1) });
        queryClient.invalidateQueries({ queryKey: hotelKeys.dashboard() });
      } else {
        toast.error("Failed to update booking");
      }
    } catch {
      toast.error("Network error updating booking");
    } finally {
      setLoading(null);
    }
  }

  const filtered = bookingsList.filter((b) => {
    const refMatch = b.booking_ref?.toLowerCase().includes(search.toLowerCase());
    const nameMatch = b.profiles?.full_name?.toLowerCase().includes(search.toLowerCase());
    const matchSearch = !search || refMatch || nameMatch;
    const matchStatus = status === "all" ? true : b.status === status;
    return matchSearch && matchStatus;
  });

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-5 max-w-4xl text-fs-ink">
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink">Bookings</h1>
          <p className="text-xs text-fs-muted mt-0.5">Manage live check-ins, guest reservations, and booking statuses.</p>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0 w-full sm:w-auto">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
                status === s
                  ? "bg-fs-ink text-white font-bold border-fs-ink shadow-xs"
                  : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:border-fs-ink"
              }`}
            >
              {s === "all" ? "All" : s.replace("_", " ")}
            </button>
          ))}
        </div>
      </motion.div>

      <motion.div variants={fadeUp} className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
        <input
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-fs-border text-fs-ink text-sm placeholder:text-fs-muted focus:outline-none focus:ring-2 focus:ring-fs-ink shadow-xs transition-all"
          placeholder="Search by booking reference or guest name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </motion.div>

      <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
        {isLoading ? (
          <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-4 sm:p-5 bg-white border border-neutral-200 rounded-2xl animate-pulse space-y-2">
                <div className="h-4 w-32 bg-neutral-100 rounded" />
                <div className="h-4 w-48 bg-neutral-100 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <GlassCard padding="lg" className="col-span-full text-center bg-white border-neutral-200/80 shadow-sm py-12">
            <Calendar size={36} className="mx-auto text-neutral-300 mb-2" />
            <p className="font-semibold text-neutral-800 text-sm">No reservations found</p>
            <p className="text-xs text-neutral-500 mt-1">
              {search || status !== "all" ? "Try clearing your filters." : "Incoming guest reservations will appear here."}
            </p>
          </GlassCard>
        ) : (
          filtered.map((b) => (
            <GlassCard key={b.id} padding="none" className="p-3.5 sm:p-5 bg-white border-neutral-200/80 shadow-sm hover:border-neutral-300 transition-all">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="font-mono text-xs text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded font-semibold border border-neutral-200">
                      {b.booking_ref}
                    </span>
                    <Badge variant={b.status} label={b.status} />
                  </div>
                  <p className="font-bold text-fs-ink text-base">{b.profiles?.full_name ?? "Guest"}</p>
                  <p className="text-sm font-medium text-fs-ink-secondary mt-0.5">
                    {b.room_types?.name || "Hourly Suite"} {b.rooms?.room_number ? `· Room ${b.rooms.room_number}` : ""}
                  </p>
                  <p className="text-xs text-fs-muted mt-1">
                    {formatDateTime(b.check_in_at)} · {b.duration_hours}h · {b.guests_count || 1} guest{(b.guests_count || 1) > 1 ? "s" : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <p className="font-black text-base sm:text-lg text-fs-ink tabular-nums">{formatINR(b.total_amount)}</p>
                  {b.status === "CONFIRMED" && (
                    <button
                      onClick={() => updateStatus(b.id, "CHECKED_IN")}
                      disabled={loading === b.id}
                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      {loading === b.id ? "…" : "Check In"}
                    </button>
                  )}
                  {b.status === "CHECKED_IN" && (
                    <button
                      onClick={() => updateStatus(b.id, "COMPLETED")}
                      disabled={loading === b.id}
                      className="px-3.5 py-1.5 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-800 hover:bg-neutral-200 text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      {loading === b.id ? "…" : "Check Out"}
                    </button>
                  )}
                </div>
              </div>
            </GlassCard>
          ))
        )}
      </motion.div>
    </motion.div>
  );
}
