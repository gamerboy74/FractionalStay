"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { formatINR, formatDuration } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  Building2,
  Users,
  CalendarDays,
  DollarSign,
  Clock,
  Star,
  MessageSquareQuote,
  ArrowUpRight,
  QrCode,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { FRACTIONAL_PALETTE } from "@/lib/themes";

interface Props {
  totalHotels: number;
  activeHotels: number;
  pendingHotels: number;
  totalUsers: number;
  verifiedUsers: number;
  totalBookings: number;
  inHouseCount: number;
  totalRevenue: number;
  platformFees: number;
  chartData: { date: string; revenue: number; fees: number }[];
  recentBookings: {
    id: string;
    booking_ref: string;
    hotel_id?: string;
    hotel_name: string;
    hotel_city: string;
    customer_name: string;
    duration_hours: number;
    total_amount: number;
    status: string;
    created_at: string;
  }[];
  recentHotels: {
    id: string;
    name: string;
    city: string;
    category: string;
    is_active: boolean;
    verification_status: string;
    created_at: string;
  }[];
  recentReviews: {
    id: string;
    rating: number;
    comment: string | null;
    hotel_name: string;
    hotel_id: string;
    customer_name: string;
    created_at: string;
  }[];
}

export function AdminDashboardClient(props: Props) {
  const {
    totalHotels,
    activeHotels,
    pendingHotels,
    totalUsers,
    verifiedUsers,
    totalBookings,
    inHouseCount,
    totalRevenue,
    platformFees,
    chartData,
    recentBookings,
    recentHotels,
    recentReviews,
  } = props;

  const kpis = [
    {
      icon: Building2,
      label: "Partner Hotels",
      value: totalHotels,
      sub: `${activeHotels} active · ${pendingHotels} pending`,
      href: "/admin/hotels",
    },
    {
      icon: Users,
      label: "Platform Members",
      value: totalUsers,
      sub: `${verifiedUsers} DigiLocker verified`,
      href: "/admin/users",
    },
    {
      icon: CalendarDays,
      label: "Total Reservations",
      value: totalBookings,
      sub: `${inHouseCount} guests currently in-house`,
      href: "/admin/bookings",
    },
    {
      icon: DollarSign,
      label: "30-Day GMV",
      value: formatINR(totalRevenue),
      sub: `${formatINR(platformFees)} net platform fees`,
      href: "/admin/financials",
    },
  ];

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 flex items-center gap-2.5">
            <span>Command Center Overview</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-fs-primary-soft text-fs-primary font-mono font-semibold border border-fs-primary/25">
              Live Production
            </span>
          </h1>
          <p className="text-xs text-fs-muted font-medium">
            FractionalStay Super Admin Platform Supervision & Operational Controls
          </p>
        </div>
      </motion.div>

      {/* Pending approval alert */}
      {pendingHotels > 0 && (
        <motion.div variants={fadeUp}>
          <Link href="/admin/hotels?filter=pending">
            <div className="border border-amber-200 bg-amber-50/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-amber-100/60 transition-all cursor-pointer shadow-sm">
              <div className="flex items-center gap-3">
                <Clock size={16} className="text-amber-700 flex-shrink-0" />
                <p className="text-xs text-amber-900 font-medium">
                  <strong className="font-bold text-amber-950">{pendingHotels} property listing{pendingHotels > 1 ? "s" : ""}</strong>{" "}
                  awaiting compliance verification and activation.
                </p>
              </div>
              <span className="text-xs font-bold text-amber-800 flex items-center gap-1">
                Review Queue <ArrowRight size={13} />
              </span>
            </div>
          </Link>
        </motion.div>
      )}

      {/* KPI tiles */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map(({ icon: Icon, label, value, sub, href }) => (
          <Link key={label} href={href}>
            <div className="h-full bg-white border border-fs-border rounded-2xl p-4 sm:p-5 shadow-sm hover:border-fs-primary hover:shadow-md transition-all group min-w-0">
              <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center mb-3 group-hover:bg-fs-primary group-hover:text-white transition-colors">
                <Icon size={18} className="text-fs-primary group-hover:text-white transition-colors" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{value}</p>
              <p className="text-xs font-bold text-fs-ink-secondary mt-1">{label}</p>
              <p className="text-[11px] text-fs-muted font-medium mt-0.5">{sub}</p>
            </div>
          </Link>
        ))}
      </motion.div>

      {/* Quick Action Shortcuts Toolbar */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link href="/admin/hotels" className="p-3.5 rounded-2xl bg-white border border-fs-border hover:border-fs-primary hover:shadow-sm transition-all flex items-center justify-between group">
          <div className="flex items-center gap-2.5">
            <Building2 size={16} className="text-fs-primary" />
            <span className="text-xs font-bold text-fs-ink">Moderate Hotels</span>
          </div>
          <ArrowUpRight size={13} className="text-fs-muted group-hover:text-fs-primary transition-colors" />
        </Link>
        <Link href="/admin/reviews" className="p-3.5 rounded-2xl bg-white border border-fs-border hover:border-fs-primary hover:shadow-sm transition-all flex items-center justify-between group">
          <div className="flex items-center gap-2.5">
            <MessageSquareQuote size={16} className="text-fs-primary" />
            <span className="text-xs font-bold text-fs-ink">Moderate Reviews</span>
          </div>
          <ArrowUpRight size={13} className="text-fs-muted group-hover:text-fs-primary transition-colors" />
        </Link>
        <Link href="/admin/bookings" className="p-3.5 rounded-2xl bg-white border border-fs-border hover:border-fs-primary hover:shadow-sm transition-all flex items-center justify-between group">
          <div className="flex items-center gap-2.5">
            <QrCode size={16} className="text-fs-primary" />
            <span className="text-xs font-bold text-fs-ink">Manage Bookings</span>
          </div>
          <ArrowUpRight size={13} className="text-fs-muted group-hover:text-fs-primary transition-colors" />
        </Link>
        <Link href="/admin/financials" className="p-3.5 rounded-2xl bg-white border border-fs-border hover:border-fs-primary hover:shadow-sm transition-all flex items-center justify-between group">
          <div className="flex items-center gap-2.5">
            <DollarSign size={16} className="text-fs-primary" />
            <span className="text-xs font-bold text-fs-ink">Disburse Payouts</span>
          </div>
          <ArrowUpRight size={13} className="text-fs-muted group-hover:text-fs-primary transition-colors" />
        </Link>
      </motion.div>

      {/* Revenue chart */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-fs-border rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-extrabold text-base text-fs-ink">30-Day Platform Volume & Revenue Share</h2>
              <p className="text-xs text-fs-muted font-medium">Gross booking volume and 10% platform take</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] text-fs-muted font-medium uppercase tracking-wider">30-Day GMV</p>
              <p className="font-black text-xl text-fs-ink">{formatINR(totalRevenue)}</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGradSalt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={FRACTIONAL_PALETTE.brand.primary} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={FRACTIONAL_PALETTE.brand.primary} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="feeGradSalt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={FRACTIONAL_PALETTE.ink.primary} stopOpacity={0.16} />
                    <stop offset="95%" stopColor={FRACTIONAL_PALETTE.ink.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={FRACTIONAL_PALETTE.border.subtle} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 10 }}
                  axisLine={{ stroke: FRACTIONAL_PALETTE.border.default }}
                  tickLine={false}
                  interval={4}
                />
                <YAxis
                  tick={{ fill: FRACTIONAL_PALETTE.ink.muted, fontSize: 10 }}
                  axisLine={{ stroke: FRACTIONAL_PALETTE.border.default }}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    background: FRACTIONAL_PALETTE.surface.canvas,
                    border: `1px solid ${FRACTIONAL_PALETTE.border.default}`,
                    borderRadius: "12px",
                    color: FRACTIONAL_PALETTE.ink.primary,
                    fontSize: "12px",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  }}
                  formatter={(v: any, name: any) => [
                    formatINR(v as number),
                    name === "revenue" ? "GMV" : "Platform Fees",
                  ] as any}
                />
                <Legend
                  formatter={(v) => (v === "revenue" ? "GMV" : "Platform Fees")}
                  wrapperStyle={{ fontSize: "11px", color: FRACTIONAL_PALETTE.ink.secondary }}
                />
                <Area type="monotone" dataKey="revenue" stroke={FRACTIONAL_PALETTE.brand.primary} strokeWidth={2.5} fill="url(#revGradSalt)" />
                <Area type="monotone" dataKey="fees" stroke={FRACTIONAL_PALETTE.ink.primary} strokeWidth={2} fill="url(#feeGradSalt)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </motion.div>

      {/* Two Column Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Recent Reservations */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-fs-border rounded-2xl shadow-sm overflow-hidden h-full flex flex-col">
            <div className="p-4 border-b border-fs-border-subtle flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-fs-ink">Live Platform Stays</h3>
                <p className="text-xs text-fs-muted font-medium">Latest reservations across properties</p>
              </div>
              <Link href="/admin/bookings" className="text-xs text-fs-primary hover:text-fs-primary-hover font-semibold flex items-center gap-1">
                View All <ArrowRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-fs-border-subtle flex-1">
              {recentBookings.map((b) => (
                <div key={b.id} className="p-3.5 flex items-center justify-between hover:bg-fs-surface transition-colors text-xs">
                  <div className="space-y-0.5 min-w-0 pr-2">
                    <p className="font-mono font-bold text-fs-ink">{b.booking_ref}</p>
                    <p className="text-neutral-700 font-medium truncate">
                      {b.hotel_name} · <span className="text-neutral-500">{b.customer_name}</span>
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {formatDuration(b.duration_hours)} · {formatINR(b.total_amount)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      b.status === "CONFIRMED"
                        ? "confirmed"
                        : b.status === "CHECKED_IN"
                        ? "occupied"
                        : b.status === "COMPLETED"
                        ? "completed"
                        : "cancelled"
                    }
                    label={b.status}
                  />
                </div>
              ))}
              {recentBookings.length === 0 && (
                <div className="p-6 text-center text-xs text-neutral-400">
                  No reservations recorded yet.
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right: Moderation & Feedback Queue */}
        <motion.div variants={fadeUp} className="space-y-6">
          {/* Recent Hotels Pending/Live */}
          <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-fs-ink">Property Registration Queue</h3>
                <p className="text-xs text-fs-muted font-medium">Newly submitted accommodations</p>
              </div>
              <Link href="/admin/hotels" className="text-xs text-fs-primary hover:text-fs-primary-hover font-semibold flex items-center gap-1">
                All Hotels <ArrowRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-fs-border-subtle">
              {recentHotels.map((h) => (
                <div key={h.id} className="p-3.5 flex items-center justify-between hover:bg-fs-surface transition-colors text-xs">
                  <div className="min-w-0 pr-2">
                    <Link
                      href={`/admin/hotels/${h.id}`}
                      className="font-bold text-fs-ink hover:underline flex items-center gap-1"
                    >
                      {h.name} <ArrowUpRight size={11} className="text-fs-muted" />
                    </Link>
                    <p className="text-[11px] text-fs-muted capitalize">
                      {h.city} · {h.category.replace("_", " ")}
                    </p>
                  </div>
                  <Badge
                    variant={h.is_active ? "available" : "pending"}
                    label={h.is_active ? "Live" : "Pending Audit"}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Recent Reviews */}
          <div className="bg-white border border-fs-border rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-fs-border-subtle flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-fs-ink">Latest Guest Feedback</h3>
                <p className="text-xs text-fs-muted font-medium">Live ratings and sentiments</p>
              </div>
              <Link href="/admin/reviews" className="text-xs text-fs-primary hover:text-fs-primary-hover font-semibold flex items-center gap-1">
                Moderation <ArrowRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-fs-border-subtle">
              {recentReviews.slice(0, 3).map((r) => (
                <div key={r.id} className="p-3.5 space-y-1 text-xs hover:bg-fs-surface transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-fs-ink">{r.hotel_name}</span>
                    <div className="flex items-center gap-1 text-amber-600 font-bold text-[11px]">
                      <Star size={11} className="fill-amber-500 text-amber-500" />
                      <span>{r.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-neutral-700 italic truncate font-medium">
                    {r.comment ? `“${r.comment}”` : "Rated stay."}
                  </p>
                  <p className="text-[11px] text-neutral-500">By {r.customer_name}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
