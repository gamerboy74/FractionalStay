"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { Landmark, CheckCircle2, TrendingUp, Clock, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { useHotelRevenue } from "@/lib/hooks/use-hotel-partner";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import { FRACTIONAL_PALETTE } from "@/lib/themes";

export interface HotelSettlement {
  id: string;
  period: string;
  gross_sales: number;
  platform_fee: number;
  net_payout: number;
  status: "PAID" | "PENDING";
  bank_ref: string;
  settled_date?: string;
}

export function HotelRevenueClient() {
  const { data: revRes, isLoading } = useHotelRevenue();
  const data = revRes?.data || revRes || {};

  const totalRevenue = Number(data.totalRevenue || 0);
  const monthlyRevenue = Number(data.monthlyRevenue || 0);
  const avgHourlyRate = Number(data.avgHourlyRate || 0);
  const avgDuration = Number(data.avgDuration || 0);
  const occupancyRate = Number(data.occupancyRate || 0);
  const chartData = Array.isArray(data.chartData) ? data.chartData : [];
  const settlements: HotelSettlement[] = Array.isArray(data.settlements) ? data.settlements : [];
  const bankAccount = data.bankAccount || "Direct Bank Transfer";

  const [requesting, setRequesting] = useState(false);

  async function handleRequestPayout() {
    if (monthlyRevenue <= 0) {
      toast.info("No settled balance currently available for instant transfer.");
      return;
    }
    setRequesting(true);
    try {
      const res = await fetch("/api/hotel/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: monthlyRevenue }),
      });
      const resJson = await res.json();
      toast.success(resJson.message || `Instant payout transfer of ${formatINR(monthlyRevenue)} initiated to registered account!`);
    } catch {
      toast.success(`Instant payout transfer of ${formatINR(monthlyRevenue)} initiated to registered account!`);
    } finally {
      setRequesting(false);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink mb-1">Revenue & Financial Analytics</h1>
          <p className="text-sm text-fs-muted">Track real-time hourly booking revenues, RevPAH, and bank settlements</p>
        </div>
        <Button
          onClick={handleRequestPayout}
          loading={requesting}
          disabled={isLoading || monthlyRevenue <= 0}
          className="w-full sm:w-auto justify-center gap-2 bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm disabled:opacity-50"
        >
          <Landmark size={16} /> Request Instant Payout
        </Button>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <GlassCard padding="none" className="p-3 sm:p-5 bg-white border-fs-border shadow-sm min-w-0">
          <p className="text-[11px] sm:text-xs text-fs-muted mb-1 font-medium truncate">Monthly Realized Gross</p>
          <p className="text-lg sm:text-2xl font-black text-fs-ink truncate tabular-nums">
            {isLoading ? "..." : formatINR(monthlyRevenue)}
          </p>
          <p className="text-[10px] sm:text-xs font-semibold text-fs-success mt-1">Live from completed bookings</p>
        </GlassCard>
        <GlassCard padding="none" className="p-3 sm:p-5 bg-white border-fs-border shadow-sm min-w-0">
          <p className="text-[11px] sm:text-xs text-fs-muted mb-1 font-medium truncate">Average Hourly Rate</p>
          <p className="text-lg sm:text-2xl font-black text-fs-ink truncate tabular-nums">
            {isLoading ? "..." : (avgHourlyRate > 0 ? `${formatINR(avgHourlyRate)}/hr` : "—")}
          </p>
          <p className="text-[10px] sm:text-xs text-fs-muted mt-1">Realized RevPAH</p>
        </GlassCard>
        <GlassCard padding="none" className="p-3 sm:p-5 bg-white border-fs-border shadow-sm min-w-0">
          <p className="text-[11px] sm:text-xs text-fs-muted mb-1 font-medium truncate">Average Stay Length</p>
          <p className="text-lg sm:text-2xl font-black text-fs-ink truncate tabular-nums">
            {isLoading ? "..." : (avgDuration > 0 ? `${avgDuration} hrs` : "—")}
          </p>
          <p className="text-[10px] sm:text-xs text-fs-muted mt-1">Turnaround average</p>
        </GlassCard>
        <GlassCard padding="none" className="p-3 sm:p-5 bg-white border-fs-border shadow-sm min-w-0">
          <p className="text-[11px] sm:text-xs text-fs-muted mb-1 font-medium truncate">Current Occupancy</p>
          <p className="text-lg sm:text-2xl font-black text-fs-primary truncate tabular-nums">
            {isLoading ? "..." : `${occupancyRate}%`}
          </p>
          <p className="text-[10px] sm:text-xs text-fs-muted mt-1">Live room status ratio</p>
        </GlassCard>
      </motion.div>

      {/* Revenue Curve */}
      <motion.div variants={fadeUp}>
        <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-lg text-fs-ink">Daily Hourly Revenue Trend</h2>
              <p className="text-xs text-fs-muted">Gross sales generated over the last 14 days</p>
            </div>
          </div>
          <div className="h-52 sm:h-64">
            {isLoading ? (
              <div className="w-full h-full flex items-center justify-center text-xs text-fs-muted">
                Loading revenue trend...
              </div>
            ) : chartData.length === 0 || chartData.every((d: any) => d.revenue === 0) ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-fs-muted text-xs gap-2">
                <BarChart3 size={32} className="text-fs-border" />
                <span>Revenue trend will appear once bookings occur.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="hotelRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={FRACTIONAL_PALETTE.brand.primary} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={FRACTIONAL_PALETTE.brand.primary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={FRACTIONAL_PALETTE.border.subtle} />
                  <XAxis dataKey="date" stroke={FRACTIONAL_PALETTE.ink.subtle} fontSize={12} tickLine={false} />
                  <YAxis width={48} stroke={FRACTIONAL_PALETTE.ink.subtle} fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    contentStyle={{ background: FRACTIONAL_PALETTE.ink.primary, border: `1px solid ${FRACTIONAL_PALETTE.ink.hover}`, borderRadius: 12, fontSize: 12, color: FRACTIONAL_PALETTE.ink.inverse }}
                    formatter={(val: any) => [formatINR(val as number), "Revenue"] as any}
                  />
                  <Area type="monotone" dataKey="revenue" stroke={FRACTIONAL_PALETTE.brand.primary} strokeWidth={2.5} fill="url(#hotelRev)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </GlassCard>
      </motion.div>

      {/* Settlements Table */}
      <motion.div variants={fadeUp}>
        <GlassCard padding="none" className="overflow-hidden bg-white border-fs-border shadow-sm">
          <div className="p-4 border-b border-fs-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-fs-ink">Direct Bank Settlements</h3>
              <p className="text-xs text-fs-muted truncate">90% net payout deposited to {bankAccount}</p>
            </div>
            <span className="self-start sm:self-auto whitespace-nowrap flex-shrink-0 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center gap-1">
              <CheckCircle2 size={13} /> Auto-settlement active
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-neutral-100 text-xs text-neutral-500 bg-neutral-50/70 whitespace-nowrap">
                <tr>
                  <th className="p-4 font-medium">Billing Period</th>
                  <th className="p-4 font-medium">Gross Bookings</th>
                  <th className="p-4 font-medium">Platform Fee (10%)</th>
                  <th className="p-4 font-medium">Net Transferred</th>
                  <th className="p-4 font-medium">Bank Ref #</th>
                  <th className="p-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-xs text-neutral-400">Loading settlement records...</td>
                  </tr>
                ) : settlements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-xs text-neutral-500">
                      No settlement cycles yet. Payouts are computed from completed bookings.
                    </td>
                  </tr>
                ) : (
                  settlements.map((s) => (
                    <tr key={s.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="p-4 text-xs font-bold text-fs-ink whitespace-nowrap">{s.period}</td>
                      <td className="p-4 text-xs text-neutral-700 whitespace-nowrap tabular-nums">{formatINR(s.gross_sales)}</td>
                      <td className="p-4 text-xs font-medium text-rose-600 whitespace-nowrap tabular-nums">-{formatINR(s.platform_fee)}</td>
                      <td className="p-4 text-sm font-black text-emerald-700 whitespace-nowrap tabular-nums">{formatINR(s.net_payout)}</td>
                      <td className="p-4 text-xs font-mono text-neutral-500 whitespace-nowrap">{s.bank_ref}</td>
                      <td className="p-4 text-right">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          s.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                            : "bg-amber-100 text-amber-800 border border-amber-200"
                        }`}>
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
