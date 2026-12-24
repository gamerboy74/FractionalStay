"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  CalendarDays,
  TrendingUp,
  BedDouble,
  Clock,
  ArrowRight,
  RefreshCw,
  MessageSquare,
  Zap,
  QrCode,
  Sparkles,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
  ArrowUpRight,
  Users,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatINR, formatLocalTime, getInitials, cn } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { useHotelDashboard, hotelKeys } from "@/lib/hooks/use-hotel-partner";
import { FRACTIONAL_PALETTE } from "@/lib/themes";

interface BookingItem {
  id: string;
  booking_ref?: string;
  status: string;
  total_amount?: number;
  duration_hours?: number;
  guests_count?: number;
  check_in_at: string;
  check_out_at: string;
  created_at?: string;
  profiles?: { full_name?: string };
  room_types?: { name?: string };
  rooms?: { room_number?: string };
}

interface ConciergeSummary {
  unreadTotal: number;
  threadCount: number;
  latestGuest?: string;
  latestMessage?: string;
  latestTime?: string;
}

interface VisibilitySummary {
  multiplier: number;
  isPinned: boolean;
  badgeLabel: string;
  estimatedCityRank: string;
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={cn("rounded-xl bg-fs-surface-muted animate-pulse", className)} />;
}

export function HotelDashboardClient() {
  const qc = useQueryClient();
  const { data, isLoading, isFetching, isError, dataUpdatedAt } = useHotelDashboard();

  const [chartMetric, setChartMetric] = useState<"revenue" | "bookings">("revenue");
  const [queueFilter, setQueueFilter] = useState<"all" | "active" | "completed">("all");
  const [concierge, setConcierge] = useState<ConciergeSummary | null>(null);
  const [visibility, setVisibility] = useState<VisibilitySummary | null>(null);
  const [mountTime] = useState(() => Date.now());

  // Hydrate real concierge thread count & visibility tier (non-blocking)
  useEffect(() => {
    let active = true;

    fetch("/api/concierge?all_threads=true")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.threads || !Array.isArray(json.threads)) return;
        const threads = json.threads;
        const unreadTotal = threads.reduce(
          (sum: number, t: { unreadCount?: number }) => sum + (t.unreadCount ?? 0),
          0
        );
        const latest = threads[0];
        setConcierge({
          unreadTotal,
          threadCount: threads.length,
          latestGuest: latest?.guestName,
          latestMessage: latest?.lastMessage,
          latestTime: latest?.lastMessageTime,
        });
      })
      .catch(() => {});

    fetch("/api/hotel/visibility")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        const d = json.data;
        setVisibility({
          multiplier: d.multiplier ?? 1,
          isPinned: Boolean(d.isPinned),
          badgeLabel: d.badgeLabel || "Verified Partner",
          estimatedCityRank: d.estimatedCityRank || "Standard Rotation",
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const hotel = (data?.hotel ?? {}) as Record<string, string | boolean | undefined>;
  const todayBookings = useMemo(
    () => (data?.todayBookings ?? []) as BookingItem[],
    [data?.todayBookings]
  );
  const weekBookings = useMemo(
    () => (data?.weekBookings ?? []) as BookingItem[],
    [data?.weekBookings]
  );
  const roomCount = data?.roomCount ?? 0;

  const isLive = Boolean(hotel.isLive ?? hotel.is_active);
  const hotelName = String(hotel.hotelName || hotel.name || "Your Property");
  const hotelCity = String(hotel.city || "India");

  // Derived real metrics
  const metrics = useMemo(() => {
    const validToday = todayBookings.filter((b) => b.status !== "CANCELLED");
    const validWeek = weekBookings.filter((b) => b.status !== "CANCELLED");

    const todayRevenue = validToday.reduce((s, b) => s + Number(b.total_amount || 0), 0);
    const weekRevenue = validWeek.reduce((s, b) => s + Number(b.total_amount || 0), 0);
    const activeNow = todayBookings.filter((b) =>
      ["CONFIRMED", "CHECKED_IN"].includes(b.status)
    ).length;
    const completedToday = todayBookings.filter((b) => b.status === "COMPLETED").length;

    const avgBookingValue =
      validWeek.length > 0 ? Math.round(weekRevenue / validWeek.length) : 0;
    const avgDuration =
      validWeek.length > 0
        ? (
            validWeek.reduce((s, b) => s + Number(b.duration_hours || 0), 0) /
            validWeek.length
          ).toFixed(1)
        : "0.0";

    const utilizationPct =
      roomCount > 0 ? Math.min(100, Math.round((activeNow / roomCount) * 100)) : 0;

    return {
      todayCount: todayBookings.length,
      validTodayCount: validToday.length,
      weekCount: validWeek.length,
      todayRevenue,
      weekRevenue,
      activeNow,
      completedToday,
      avgBookingValue,
      avgDuration,
      utilizationPct,
    };
  }, [todayBookings, weekBookings, roomCount]);

  // 7-day trend dataset
  const chartAnchorMs = dataUpdatedAt || mountTime;
  const chartData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(chartAnchorMs - (6 - i) * 86400000);
      const dayLabel = d.toLocaleDateString("en-IN", { weekday: "short" });
      const dayStr = d.toISOString().slice(0, 10);
      const dayBookings = weekBookings.filter(
        (b) => b.status !== "CANCELLED" && b.created_at?.startsWith(dayStr)
      );
      const revenue = dayBookings.reduce((s, b) => s + Number(b.total_amount || 0), 0);
      return { day: dayLabel, revenue, bookings: dayBookings.length };
    });
  }, [weekBookings, chartAnchorMs]);

  const peakDay = useMemo(() => {
    return chartData.reduce(
      (best, cur) => (cur.revenue > best.revenue ? cur : best),
      chartData[0] ?? { day: "—", revenue: 0, bookings: 0 }
    );
  }, [chartData]);

  // Filtered today's queue
  const filteredToday = useMemo(() => {
    if (queueFilter === "active") {
      return todayBookings.filter((b) =>
        ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(b.status)
      );
    }
    if (queueFilter === "completed") {
      return todayBookings.filter((b) => b.status === "COMPLETED");
    }
    return todayBookings;
  }, [todayBookings, queueFilter]);

  const todayDateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

  const lastRefreshed = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const quickActions = [
    { href: "/hotel/scanner", label: "Scan QR", icon: QrCode, primary: true },
    { href: "/hotel/bookings", label: "Bookings", icon: CalendarDays },
    { href: "/hotel/rooms", label: "Rooms", icon: BedDouble },
    { href: "/hotel/concierge", label: "Concierge", icon: MessageSquare },
    { href: "/hotel/revenue", label: "Payouts", icon: IndianRupee },
  ];

  return (
    <motion.div
      variants={staggerChildren}
      initial="hidden"
      animate="visible"
      className="space-y-5 sm:space-y-6 max-w-7xl mx-auto text-fs-ink"
    >
      {/* ─── 1. CLEAN LIGHT HEADER (Matches App Theme) ─── */}
      <motion.section
        variants={fadeUp}
        className="bg-white border border-fs-border rounded-2xl p-4 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-fs-muted">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-bold",
                  isLoading
                    ? "bg-fs-surface border-fs-border text-fs-muted"
                    : isLive
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : hotel.verificationStatus === "CHANGES_REQUESTED"
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-sky-50 border-sky-200 text-sky-800"
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    isLoading
                      ? "bg-fs-subtle animate-pulse"
                      : isLive
                      ? "bg-emerald-500 animate-pulse"
                      : hotel.verificationStatus === "CHANGES_REQUESTED"
                      ? "bg-amber-500"
                      : "bg-sky-500"
                  )}
                />
                {isLoading
                  ? "Syncing..."
                  : isLive
                  ? "Live & Accepting Bookings"
                  : hotel.verificationStatus === "CHANGES_REQUESTED"
                  ? "Revisions Requested"
                  : "Pending Admin Approval"}
              </span>
              <span className="text-fs-border-strong">·</span>
              <span>{todayDateLabel}</span>
              {lastRefreshed && (
                <>
                  <span className="hidden sm:inline text-fs-border-strong">·</span>
                  <span className="hidden sm:inline font-mono text-[10px] text-fs-subtle">
                    Synced {lastRefreshed}
                  </span>
                </>
              )}
            </div>

            {isLoading ? (
              <div className="space-y-2 pt-1">
                <SkeletonBlock className="h-7 w-52" />
                <SkeletonBlock className="h-4 w-36" />
              </div>
            ) : (
              <>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-fs-ink leading-tight truncate">
                  {hotelName}
                </h1>
                <p className="text-xs sm:text-sm text-fs-muted font-medium">
                  {hotelCity} · {roomCount} {roomCount === 1 ? "unit" : "units"} configured ·{" "}
                  <span className="font-mono text-fs-ink font-bold tabular-nums">
                    {metrics.activeNow} active
                  </span>{" "}
                  right now
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href="/hotel/scanner"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold shadow-sm transition-all active:scale-95 whitespace-nowrap"
            >
              <QrCode size={15} />
              <span>Scan QR Pass</span>
            </Link>

            <button
              type="button"
              onClick={() => qc.invalidateQueries({ queryKey: hotelKeys.dashboard() })}
              aria-label="Refresh dashboard"
              disabled={isFetching}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-fs-surface border border-fs-border text-fs-ink-secondary hover:text-fs-ink transition-colors cursor-pointer disabled:opacity-60"
              title="Refresh live dashboard data"
            >
              <RefreshCw size={15} className={cn(isFetching && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Quick-Ops Shortcut Grid — all 5 visible at once on mobile */}
        <div className="pt-3 border-t border-fs-border-subtle grid grid-cols-5 gap-1.5 sm:flex sm:items-center sm:gap-2">
          {quickActions.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full bg-fs-surface hover:bg-fs-surface-muted border border-fs-border text-[10px] sm:text-[11px] font-semibold text-fs-ink transition-colors min-w-0"
            >
              <Icon size={14} className="text-fs-primary flex-shrink-0" />
              <span className="truncate max-w-full">{label}</span>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* ─── 2. MODERATION / VERIFICATION ALERT (when not live) ─── */}
      {!isLoading && !isLive && (
        <motion.div variants={fadeUp}>
          <div
            className={cn(
              "p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center items-start gap-3.5 shadow-xs",
              hotel.verificationStatus === "CHANGES_REQUESTED"
                ? "bg-amber-50 border-amber-200 text-amber-950"
                : "bg-sky-50/80 border-sky-200 text-sky-950"
            )}
          >
            <div
              className={cn(
                "p-2 rounded-xl flex-shrink-0",
                hotel.verificationStatus === "CHANGES_REQUESTED"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-sky-100 text-sky-700"
              )}
            >
              <AlertCircle size={18} />
            </div>
            <div className="flex-1 min-w-0 text-xs">
              <h4 className="font-bold text-sm mb-0.5">
                {hotel.verificationStatus === "CHANGES_REQUESTED"
                  ? "Action Needed: Revisions Requested by Admin"
                  : "Property Under Verification Review"}
              </h4>
              <p className="leading-relaxed opacity-90">
                {hotel.verificationStatus === "CHANGES_REQUESTED"
                  ? String(
                      hotel.adminNotes ||
                        "Please review your property photos or KYC documents before going live."
                    )
                  : "Our moderation team verifies safety documentation and listing accuracy before activation. Typical turnaround is under 2 hours."}
              </p>
            </div>
            <Link
              href="/hotel/onboarding"
              className="w-full sm:w-auto text-center text-xs font-bold px-4 py-2 rounded-xl bg-white border border-neutral-300 hover:border-fs-ink text-fs-ink transition-colors flex-shrink-0 whitespace-nowrap"
            >
              Update Listing
            </Link>
          </div>
        </motion.div>
      )}

      {/* ─── 3. EXECUTIVE KPI METRIC STRIP ─── */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Today's Revenue */}
        <div className="bg-white border border-fs-border rounded-2xl p-4 sm:p-5 shadow-xs hover:border-fs-border-strong transition-colors min-w-0 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fs-muted truncate">
              Today&apos;s Revenue
            </span>
            <div className="p-2 rounded-xl bg-fs-primary-soft text-fs-primary flex-shrink-0">
              <TrendingUp size={15} />
            </div>
          </div>
          {isLoading ? (
            <SkeletonBlock className="h-7 w-24" />
          ) : (
            <div>
              <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-fs-ink truncate">
                {formatINR(metrics.todayRevenue)}
              </p>
              <p className="text-[11px] text-fs-muted font-medium mt-0.5 truncate">
                {metrics.validTodayCount} billable {metrics.validTodayCount === 1 ? "stay" : "stays"}
              </p>
            </div>
          )}
        </div>

        {/* KPI 2: Today's Bookings */}
        <div className="bg-white border border-fs-border rounded-2xl p-4 sm:p-5 shadow-xs hover:border-fs-border-strong transition-colors min-w-0 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fs-muted truncate">
              Today&apos;s Bookings
            </span>
            <div className="p-2 rounded-xl bg-fs-surface text-fs-ink border border-fs-border-subtle flex-shrink-0">
              <CalendarDays size={15} />
            </div>
          </div>
          {isLoading ? (
            <SkeletonBlock className="h-7 w-16" />
          ) : (
            <div>
              <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-fs-ink">
                {metrics.todayCount}
              </p>
              <p className="text-[11px] text-fs-muted font-medium mt-0.5 truncate">
                {metrics.completedToday} checked out
              </p>
            </div>
          )}
        </div>

        {/* KPI 3: Live Occupancy / Active */}
        <div className="bg-white border border-fs-border rounded-2xl p-4 sm:p-5 shadow-xs hover:border-fs-border-strong transition-colors min-w-0 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fs-muted truncate">
              Active Now
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 flex-shrink-0">
              <Clock size={15} />
            </div>
          </div>
          {isLoading ? (
            <SkeletonBlock className="h-7 w-16" />
          ) : (
            <div>
              <div className="flex items-baseline gap-1.5">
                <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-fs-ink">
                  {metrics.activeNow}
                </p>
                <span className="text-xs font-mono text-fs-muted">/ {roomCount}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-fs-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-fs-primary transition-all duration-500"
                    style={{ width: `${metrics.utilizationPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono font-bold text-fs-muted tabular-nums flex-shrink-0">
                  {metrics.utilizationPct}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* KPI 4: Avg Booking Value */}
        <div className="bg-white border border-fs-border rounded-2xl p-4 sm:p-5 shadow-xs hover:border-fs-border-strong transition-colors min-w-0 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fs-muted truncate">
              Avg Stay Value
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-fs-success flex-shrink-0">
              <IndianRupee size={15} />
            </div>
          </div>
          {isLoading ? (
            <SkeletonBlock className="h-7 w-20" />
          ) : (
            <div>
              <p className="text-xl sm:text-2xl font-black font-mono tabular-nums text-fs-ink truncate">
                {metrics.avgBookingValue > 0 ? formatINR(metrics.avgBookingValue) : "—"}
              </p>
              <p className="text-[11px] text-fs-muted font-medium mt-0.5 truncate">
                {metrics.weekCount > 0 ? `Avg ${metrics.avgDuration}h stay (7d)` : "No 7d stays yet"}
              </p>
            </div>
          )}
        </div>
      </motion.div>

      {/* ─── 4. ASYMMETRIC ANALYTICS + OPERATIONS PULSE ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left 8 Cols: 7-Day Performance Chart */}
        <motion.div variants={fadeUp} className="lg:col-span-8 min-w-0">
          <div className="bg-white border border-fs-border rounded-2xl p-4 sm:p-6 shadow-xs h-full flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="min-w-0">
                <h2 className="font-bold text-base text-fs-ink">7-Day Performance Trend</h2>
                <p className="text-xs text-fs-muted">
                  Realized gross revenue &amp; booking velocity across the past week
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-fs-surface border border-fs-border self-start sm:self-auto flex-shrink-0">
                {(["revenue", "bookings"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartMetric(mode)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-[11px] font-bold capitalize transition-all cursor-pointer",
                      chartMetric === mode
                        ? "bg-fs-ink text-white shadow-xs"
                        : "text-fs-muted hover:text-fs-ink"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-5">
              <div className="rounded-xl bg-fs-surface border border-fs-border-subtle p-2.5 sm:p-3 min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fs-muted block truncate">
                  7d Gross
                </span>
                <span className="text-sm sm:text-base font-black font-mono tabular-nums text-fs-ink block truncate mt-0.5">
                  {isLoading ? "—" : formatINR(metrics.weekRevenue)}
                </span>
              </div>
              <div className="rounded-xl bg-fs-surface border border-fs-border-subtle p-2.5 sm:p-3 min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fs-muted block truncate">
                  7d Bookings
                </span>
                <span className="text-sm sm:text-base font-black font-mono tabular-nums text-fs-ink block truncate mt-0.5">
                  {isLoading ? "—" : metrics.weekCount}
                </span>
              </div>
              <div className="rounded-xl bg-fs-surface border border-fs-border-subtle p-2.5 sm:p-3 min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fs-muted block truncate">
                  Peak Day
                </span>
                <span className="text-sm sm:text-base font-black font-mono tabular-nums text-fs-primary block truncate mt-0.5">
                  {isLoading ? "—" : peakDay.revenue > 0 ? peakDay.day : "—"}
                </span>
              </div>
            </div>

            <div className="h-56 sm:h-60 mt-auto">
              {isLoading ? (
                <SkeletonBlock className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  {chartMetric === "revenue" ? (
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                      <defs>
                        <linearGradient id="partnerRevGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="5%"
                            stopColor={FRACTIONAL_PALETTE.brand.primary}
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="95%"
                            stopColor={FRACTIONAL_PALETTE.brand.primary}
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={FRACTIONAL_PALETTE.border.subtle}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        width={46}
                        tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) =>
                          v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          background: FRACTIONAL_PALETTE.ink.primary,
                          border: `1px solid ${FRACTIONAL_PALETTE.ink.hover}`,
                          borderRadius: "12px",
                          color: FRACTIONAL_PALETTE.ink.inverse,
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                        formatter={(v) => [formatINR(Number(v ?? 0)), "Revenue"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke={FRACTIONAL_PALETTE.brand.primary}
                        strokeWidth={2.5}
                        fill="url(#partnerRevGrad)"
                        activeDot={{ r: 5, fill: FRACTIONAL_PALETTE.brand.primary, strokeWidth: 0 }}
                      />
                    </AreaChart>
                  ) : (
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={FRACTIONAL_PALETTE.border.subtle}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        width={36}
                        allowDecimals={false}
                        tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: FRACTIONAL_PALETTE.ink.primary,
                          border: `1px solid ${FRACTIONAL_PALETTE.ink.hover}`,
                          borderRadius: "12px",
                          color: FRACTIONAL_PALETTE.ink.inverse,
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                        formatter={(v) => [Number(v ?? 0), "Bookings"]}
                      />
                      <Bar
                        dataKey="bookings"
                        fill={FRACTIONAL_PALETTE.brand.primary}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right 4 Cols: Operations Pulse — 2-col side-by-side on mobile & tablet */}
        <motion.div variants={fadeUp} className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-2.5 sm:gap-4 min-w-0">
          {/* Concierge Pulse */}
          <div className="bg-white border border-fs-border rounded-2xl p-3 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-fs-primary-soft text-fs-primary flex items-center justify-center flex-shrink-0">
                    <MessageSquare size={15} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs sm:text-sm text-fs-ink leading-tight truncate">Concierge</h3>
                    <p className="text-[10px] sm:text-[11px] text-fs-muted truncate">
                      {concierge
                        ? `${concierge.threadCount} ${concierge.threadCount === 1 ? "thread" : "threads"}`
                        : "Guest chat"}
                    </p>
                  </div>
                </div>
                {concierge && concierge.unreadTotal > 0 ? (
                  <span className="self-start px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black bg-fs-primary text-white whitespace-nowrap flex-shrink-0">
                    {concierge.unreadTotal} new
                  </span>
                ) : (
                  <span className="self-start px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-fs-surface text-fs-muted border border-fs-border whitespace-nowrap flex-shrink-0">
                    Caught up
                  </span>
                )}
              </div>

              <div className="p-2 sm:p-3 rounded-xl bg-fs-surface border border-fs-border-subtle text-[11px] sm:text-xs mb-3 sm:mb-4 space-y-0.5">
                {concierge?.latestGuest ? (
                  <>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-fs-ink truncate">{concierge.latestGuest}</span>
                      <span className="hidden sm:inline text-[10px] text-fs-muted whitespace-nowrap flex-shrink-0">
                        {concierge.latestTime || "Recent"}
                      </span>
                    </div>
                    <p className="text-fs-ink-secondary line-clamp-2 leading-snug">
                      {concierge.latestMessage}
                    </p>
                  </>
                ) : (
                  <p className="text-fs-muted line-clamp-2 leading-snug">
                    Arrival questions &amp; gate PINs.
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/hotel/concierge"
              className="w-full py-2 sm:py-2.5 px-2.5 sm:px-4 rounded-xl bg-fs-ink hover:bg-fs-ink-hover text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Open Chat</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          {/* Search Visibility Pulse */}
          <div className="bg-white border border-fs-border rounded-2xl p-3 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-fs-accent-soft text-amber-700 flex items-center justify-center flex-shrink-0">
                    <Zap size={15} className="fill-amber-600 text-amber-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs sm:text-sm text-fs-ink leading-tight truncate">Visibility</h3>
                    <p className="text-[10px] sm:text-[11px] text-fs-muted truncate">{hotelCity} rank</p>
                  </div>
                </div>
                <span className="self-start px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black font-mono bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap flex-shrink-0">
                  {(visibility?.multiplier ?? 1).toFixed(1)}x Boost
                </span>
              </div>

              <div className="p-2 sm:p-3 rounded-xl bg-fs-surface border border-fs-border-subtle space-y-1.5 mb-3 sm:mb-4 text-[11px] sm:text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                  <span className="text-fs-muted text-[10px] sm:text-xs">Rank</span>
                  <span className="font-bold text-fs-ink truncate">
                    {visibility?.estimatedCityRank ?? "Standard"}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                  <span className="text-fs-muted text-[10px] sm:text-xs">Badge</span>
                  <span className="inline-flex items-center gap-1 font-bold text-fs-primary truncate">
                    <Sparkles size={10} className="flex-shrink-0" />
                    <span className="truncate">{visibility?.badgeLabel ?? "Verified"}</span>
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/hotel/visibility"
              className="w-full py-2 sm:py-2.5 px-2.5 sm:px-4 rounded-xl bg-white border border-fs-border hover:border-fs-ink text-fs-ink font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>View Rank</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </motion.div>
      </div>

      {/* ─── 5. TODAY'S ARRIVAL & TURNOVER QUEUE ─── */}
      <motion.section
        variants={fadeUp}
        className="bg-white border border-fs-border rounded-2xl shadow-xs overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-fs-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-bold text-base text-fs-ink">Today&apos;s Arrival &amp; Turnover Queue</h2>
            <p className="text-xs text-fs-muted">
              Live check-ins, active slots, and completed turnovers for {todayDateLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="inline-flex items-center p-1 rounded-xl bg-fs-surface border border-fs-border">
              {(
                [
                  { id: "all", label: `All (${todayBookings.length})` },
                  { id: "active", label: `Active (${metrics.activeNow})` },
                  { id: "completed", label: `Done (${metrics.completedToday})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer",
                    queueFilter === tab.id
                      ? "bg-white text-fs-ink shadow-xs"
                      : "text-fs-muted hover:text-fs-ink"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              href="/hotel/bookings"
              className="text-xs font-bold text-fs-primary hover:text-fs-primary-hover inline-flex items-center gap-1 whitespace-nowrap ml-auto sm:ml-1"
            >
              <span>View all</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4 sm:p-5 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center space-y-2.5">
            <AlertCircle size={28} className="mx-auto text-fs-danger" />
            <p className="text-sm font-bold text-fs-ink">Could not load today&apos;s bookings</p>
            <p className="text-xs text-fs-muted">Check your connection and retry fetching live ledger data.</p>
            <button
              type="button"
              onClick={() => qc.invalidateQueries({ queryKey: hotelKeys.dashboard() })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-fs-ink text-white text-xs font-bold cursor-pointer mt-1"
            >
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        ) : filteredToday.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-fs-surface border border-fs-border flex items-center justify-center mx-auto text-fs-muted">
              <CheckCircle2 size={20} />
            </div>
            <p className="text-sm font-bold text-fs-ink">
              {queueFilter === "all"
                ? "No arrivals scheduled today"
                : `No ${queueFilter} stays right now`}
            </p>
            <p className="text-xs text-fs-muted max-w-sm mx-auto">
              New hourly bookings will appear here automatically every minute as guests reserve slots.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-fs-border-subtle">
            {filteredToday.map((b) => {
              const guestName = b.profiles?.full_name || "Verified Guest";
              const unitLabel = b.rooms?.room_number
                ? `Unit #${b.rooms.room_number}`
                : b.room_types?.name || "Hourly Suite";

              return (
                <div
                  key={b.id}
                  className="p-4 sm:px-5 hover:bg-fs-surface/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-fs-surface border border-fs-border flex items-center justify-center font-bold text-xs text-fs-ink flex-shrink-0">
                      {getInitials(guestName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-fs-ink truncate">{guestName}</p>
                        {b.booking_ref && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-fs-surface border border-fs-border-subtle text-fs-muted">
                            {b.booking_ref}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-fs-muted font-medium mt-0.5">
                        <span className="font-mono tabular-nums text-fs-ink-secondary">
                          {formatLocalTime(b.check_in_at)} → {formatLocalTime(b.check_out_at)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Timer size={11} />
                          {b.duration_hours ? `${b.duration_hours}h` : "Flex"}
                        </span>
                        <span className="truncate">{unitLabel}</span>
                        {b.guests_count ? (
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Users size={11} /> {b.guests_count}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-13 sm:pl-0 flex-shrink-0">
                    <span className="text-sm font-black font-mono tabular-nums text-fs-ink">
                      {formatINR(Number(b.total_amount || 0))}
                    </span>
                    <Badge variant={b.status} label={b.status.replace("_", " ")} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}
