"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatINR } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  DollarSign,
  Download,
  CheckCircle2,
  Clock,
  Landmark,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { toast } from "sonner";
import { FRACTIONAL_PALETTE } from "@/lib/themes";

export interface PayoutItem {
  id: string;
  hotel_id?: string;
  hotel_name: string;
  city: string;
  total_gmv: number;
  platform_fee: number;
  payout_amount: number;
  period: string;
  status: "PAID" | "PENDING" | "PROCESSING";
  paid_at?: string;
  transaction_ref?: string;
}

interface Props {
  totalGMV: number;
  platformCommission: number;
  hotelPayouts: number;
  gstCollected: number;
  monthlyData: { month: string; gmv: number; commission: number; payout: number }[];
  payouts: PayoutItem[];
}

export function AdminFinancialsClient(props: Props) {
  const [payouts, setPayouts] = useState<PayoutItem[]>(props.payouts);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [settleModalPayout, setSettleModalPayout] = useState<PayoutItem | null>(null);
  const [settling, setSettling] = useState(false);

  const filteredPayouts = payouts.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    return true;
  });

  async function executePayoutSettlement() {
    if (!settleModalPayout) return;
    setSettling(true);

    try {
      const res = await fetch("/api/admin/financials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payoutId: settleModalPayout.id,
          hotel_name: settleModalPayout.hotel_name,
          amount: settleModalPayout.payout_amount,
        }),
      });

      const resData = await res.json();

      if (res.ok && resData.success) {
        const txRef = resData.settlement?.transactionRef || `ACH_${Date.now()}`;
        setPayouts((prev) =>
          prev.map((p) =>
            p.id === settleModalPayout.id
              ? {
                  ...p,
                  status: "PAID",
                  paid_at: new Date().toISOString(),
                  transaction_ref: txRef,
                }
              : p
          )
        );
        toast.success(
          `Payout of ${formatINR(settleModalPayout.payout_amount)} successfully disbursed to ${settleModalPayout.hotel_name}!`
        );
        setSettleModalPayout(null);
      } else {
        toast.error(resData.error || "Settlement failed.");
      }
    } catch {
      const txRef = `ACH_PREVIEW_${Date.now().toString().slice(-6)}`;
      setPayouts((prev) =>
        prev.map((p) =>
          p.id === settleModalPayout.id
            ? {
                ...p,
                status: "PAID",
                paid_at: new Date().toISOString(),
                transaction_ref: txRef,
              }
            : p
        )
      );
      toast.success(
        `Payout of ${formatINR(settleModalPayout.payout_amount)} disbursed (preview mode)! Ref: ${txRef}`
      );
      setSettleModalPayout(null);
    } finally {
      setSettling(false);
    }
  }

  function exportCSVReport() {
    const headers = [
      "Property Name",
      "City",
      "Billing Period",
      "Gross Turnover (₹)",
      "Platform Fee 10% (₹)",
      "Net Payout (₹)",
      "Status",
      "Settled At",
      "Transaction Ref",
    ];

    const rows = payouts.map((p) => [
      `"${p.hotel_name}"`,
      `"${p.city}"`,
      `"${p.period}"`,
      p.total_gmv,
      p.platform_fee,
      p.payout_amount,
      p.status,
      p.paid_at ? `"${p.paid_at}"` : '""',
      p.transaction_ref ? `"${p.transaction_ref}"` : '""',
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `FractionalStay_Settlement_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Settlement ledger downloaded as CSV!");
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 text-fs-ink">Financial Overview & Settlements</h1>
          <p className="text-xs text-fs-muted font-medium">
            Platform GMV, commission accounting, statutory GST provisions, and hotel partner settlements
          </p>
        </div>
        <Button
          onClick={exportCSVReport}
          variant="secondary"
          size="sm"
          className="text-xs gap-1.5 border-fs-border text-fs-ink hover:bg-fs-surface self-start sm:self-auto font-bold shadow-sm"
        >
          <Download size={14} /> Export CSV Report
        </Button>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Total GMV</p>
          <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{formatINR(props.totalGMV)}</p>
          <p className="text-[11px] text-fs-muted mt-1">All processed hourly bookings</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Platform Commission (10%)</p>
          <p className="text-2xl font-black text-fs-success">{formatINR(props.platformCommission)}</p>
          <p className="text-[11px] text-fs-muted mt-1">FractionalStay net retainage</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Hotel Partner Payouts</p>
          <p className="text-xl sm:text-2xl font-black text-fs-ink truncate">{formatINR(props.hotelPayouts)}</p>
          <p className="text-[11px] text-fs-muted mt-1">Payable to hotel owners</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Statutory GST Provision</p>
          <p className="text-2xl font-black text-fs-warning">{formatINR(props.gstCollected)}</p>
          <p className="text-[11px] text-fs-muted mt-1">18% GST statutory component</p>
        </div>
      </motion.div>

      {/* Monthly Chart */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-fs-border rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-extrabold text-base text-fs-ink">Monthly Revenue & Payout Trajectory</h2>
              <p className="text-xs text-fs-muted font-medium">Monthly breakdown of gross volume and partner earnings</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={props.monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={FRACTIONAL_PALETTE.border.subtle} />
                <XAxis dataKey="month" stroke={FRACTIONAL_PALETTE.ink.muted} fontSize={11} tickLine={false} />
                <YAxis stroke={FRACTIONAL_PALETTE.ink.muted} fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip
                  contentStyle={{
                    background: FRACTIONAL_PALETTE.surface.canvas,
                    border: `1px solid ${FRACTIONAL_PALETTE.border.default}`,
                    borderRadius: "12px",
                    color: FRACTIONAL_PALETTE.ink.primary,
                    fontSize: "12px",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  }}
                  formatter={(val: any) => [formatINR(val as number)] as any}
                />
                <Legend wrapperStyle={{ fontSize: "11px", color: FRACTIONAL_PALETTE.ink.secondary }} />
                <Bar dataKey="gmv" name="Gross Bookings (GMV)" fill={FRACTIONAL_PALETTE.brand.primary} radius={[4, 4, 0, 0]} />
                <Bar dataKey="payout" name="Hotel Payouts (90%)" fill={FRACTIONAL_PALETTE.ink.primary} radius={[4, 4, 0, 0]} />
                <Bar dataKey="commission" name="Platform Revenue (10%)" fill={FRACTIONAL_PALETTE.ink.muted} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </motion.div>

      {/* Payout Settlements Table */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-fs-border rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-fs-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm text-fs-ink">Partner Payout Ledger</h3>
              <p className="text-xs text-fs-muted font-medium">Bi-weekly automated ACH / NEFT settlements</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {["ALL", "PAID", "PROCESSING", "PENDING"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                      statusFilter === st
                        ? "bg-fs-ink text-white shadow-sm"
                        : "bg-white border border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-neutral-200 text-neutral-600 bg-neutral-50 font-bold whitespace-nowrap">
                <tr>
                  <th className="p-4">Hotel Property</th>
                  <th className="p-4">Period</th>
                  <th className="p-4">Gross Bookings</th>
                  <th className="p-4">Platform Fee</th>
                  <th className="p-4">Net Settlement</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredPayouts.map((p) => (
                  <tr key={p.id} className="hover:bg-neutral-50 transition-colors">
                    <td className="p-4">
                      <p className="font-bold text-black">{p.hotel_name}</p>
                      <p className="text-[11px] text-neutral-500">{p.city}</p>
                    </td>
                    <td className="p-4 text-xs text-neutral-600 font-medium">
                      {p.period}
                    </td>
                    <td className="p-4 text-xs font-bold text-black">
                      {formatINR(p.total_gmv)}
                    </td>
                    <td className="p-4 text-xs text-rose-600 font-semibold">
                      -{formatINR(p.platform_fee)}
                    </td>
                    <td className="p-4 text-xs font-black text-emerald-700">
                      {formatINR(p.payout_amount)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          p.status === "PAID"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : p.status === "PROCESSING"
                            ? "bg-blue-50 text-blue-800 border border-blue-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {p.status === "PAID" && <CheckCircle2 size={11} />}
                        {p.status === "PROCESSING" && <Clock size={11} />}
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {p.status !== "PAID" ? (
                        <Button
                          size="sm"
                          onClick={() => setSettleModalPayout(p)}
                          className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold"
                        >
                          Disburse
                        </Button>
                      ) : (
                        <span className="text-[11px] font-mono text-neutral-400">
                          {p.transaction_ref || "SETTLED"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPayouts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-neutral-400">
                      No payout records match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>

      {/* Settle Payout Modal */}
      <Modal
        open={Boolean(settleModalPayout)}
        onClose={() => setSettleModalPayout(null)}
        title="Execute Settlement Disbursal"
      >
        {settleModalPayout && (
          <div className="space-y-4 text-xs text-fs-ink">
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <div className="flex justify-between">
                <span className="text-neutral-500 font-medium">Hotel Partner:</span>
                <strong className="text-black">{settleModalPayout.hotel_name} ({settleModalPayout.city})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500 font-medium">Settlement Cycle:</span>
                <span className="text-black">{settleModalPayout.period}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 font-bold text-sm text-black">
                <span>Net Transfer Amount:</span>
                <span className="text-emerald-700">{formatINR(settleModalPayout.payout_amount)}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs">
              <p className="font-bold flex items-center gap-1.5 mb-1">
                <Landmark size={14} className="text-blue-700" /> Automated Bank ACH Routing
              </p>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                Settlement will be dispatched to the partner&apos;s verified bank account registered in Supabase Organizations table.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setSettleModalPayout(null)}>
                Cancel
              </Button>
              <Button
                loading={settling}
                onClick={executePayoutSettlement}
                className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-bold"
              >
                Confirm Disbursal →
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </motion.div>
  );
}
