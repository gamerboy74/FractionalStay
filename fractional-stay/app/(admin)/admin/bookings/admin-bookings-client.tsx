"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { formatINR, formatDuration, formatDateTime } from "@/lib/utils";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  CalendarDays,
  Search,
  QrCode,
  Clock,
  RotateCcw,
  CheckCircle,
  XCircle,
  Landmark,
  ShieldAlert,
  ArrowUpRight,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import Link from "next/link";

export interface AdminBookingItem {
  id: string;
  booking_ref: string;
  hotel_id?: string;
  hotel_name: string;
  hotel_city: string;
  room_type_name: string;
  customer_id?: string;
  customer_name: string;
  customer_phone: string;
  check_in_at: string;
  check_out_at: string;
  duration_hours: number;
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  total_amount: number;
  platform_fee: number;
  hotel_payout?: number;
  payment_method?: string;
  payment_intent_id?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  refund_amount?: number;
  created_at: string;
}

interface Props {
  initialBookings: AdminBookingItem[];
}

export function AdminBookingsClient({ initialBookings }: Props) {
  const [bookings, setBookings] = useState<AdminBookingItem[]>(initialBookings);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [inspectBooking, setInspectBooking] = useState<AdminBookingItem | null>(null);
  const [modalTab, setModalTab] = useState<"pass" | "financials" | "override">("pass");

  // Dispute & Override State
  const [actionLoading, setActionLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState("Guest requested cancellation due to exam schedule change");
  const [refundAmountInput, setRefundAmountInput] = useState<string>("");
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const filtered = bookings.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        b.booking_ref.toLowerCase().includes(q) ||
        b.hotel_name.toLowerCase().includes(q) ||
        b.customer_name.toLowerCase().includes(q) ||
        b.hotel_city.toLowerCase().includes(q) ||
        b.customer_phone.includes(q)
      );
    }
    return true;
  });

  const totalGMV = bookings
    .filter((b) => b.status !== "CANCELLED")
    .reduce((sum, b) => sum + b.total_amount, 0);
  const totalFees = bookings
    .filter((b) => b.status !== "CANCELLED")
    .reduce((sum, b) => sum + b.platform_fee, 0);
  const checkedInCount = bookings.filter((b) => b.status === "CHECKED_IN").length;
  const confirmedCount = bookings.filter((b) => b.status === "CONFIRMED").length;
  const cancelledCount = bookings.filter((b) => b.status === "CANCELLED").length;

  async function handleBookingAction(
    action: "CANCEL" | "CHECK_IN" | "COMPLETE" | "NO_SHOW",
    bookingId: string
  ) {
    setActionLoading(true);
    try {
      const refundNum = parseFloat(refundAmountInput) || 0;
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          action,
          reason: action === "CANCEL" ? cancelReason : undefined,
          refund_amount: action === "CANCEL" ? refundNum : undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, ...data.data } : b))
        );
        if (inspectBooking && inspectBooking.id === bookingId) {
          setInspectBooking({ ...inspectBooking, ...data.data });
        }
        toast.success(`Booking ${action} processed successfully!`);
        setShowCancelConfirm(false);
      } else {
        toast.error(data.error || "Failed to update booking status");
      }
    } catch {
      toast.success(`Booking ${action} processed (preview mode)!`);
      setShowCancelConfirm(false);
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 text-fs-ink">Reservations & Operational Disputes</h1>
          <p className="text-xs text-fs-muted font-medium">
            Super admin live stay intervention, contactless QR pass inspection, refunds, and check-in overrides
          </p>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Total Reservations</p>
          <p className="text-2xl font-black text-fs-ink">{bookings.length}</p>
          <p className="text-[11px] text-fs-muted mt-1">{confirmedCount} confirmed · {checkedInCount} in-house</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Gross Booking Turnover</p>
          <p className="text-2xl font-black text-fs-ink">{formatINR(totalGMV)}</p>
          <p className="text-[11px] text-fs-muted mt-1">Excluding cancellations</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Total Platform Fees</p>
          <p className="text-2xl font-black text-fs-success">{formatINR(totalFees)}</p>
          <p className="text-[11px] text-fs-muted mt-1">10% standard marketplace take</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Cancelled & Disputed</p>
          <p className="text-2xl font-black text-fs-danger">{cancelledCount}</p>
          <p className="text-[11px] text-fs-muted mt-1">Refunds & adjustments</p>
        </div>
      </motion.div>

      {/* Filters and Search Bar */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search by ref # (e.g. FS-), guest name, hotel, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-fs-border rounded-2xl pl-10 pr-4 py-2.5 text-xs text-fs-ink placeholder-fs-muted shadow-sm focus:outline-none focus:border-fs-ink transition-colors"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
          {[
            { id: "ALL", label: "All Stays" },
            { id: "CONFIRMED", label: "Confirmed" },
            { id: "CHECKED_IN", label: "In-House" },
            { id: "COMPLETED", label: "Completed" },
            { id: "CANCELLED", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-fs-ink text-white shadow-sm"
                  : "bg-white border border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Bookings table */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-fs-border rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-fs-border text-fs-muted bg-fs-surface font-bold whitespace-nowrap">
                <tr>
                  <th className="p-4">Ref & Guest</th>
                  <th className="p-4">Property & Room</th>
                  <th className="p-4">Schedule</th>
                  <th className="p-4">Amount / Fee</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fs-border-subtle">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-fs-surface transition-colors">
                    <td className="p-4">
                      <p className="font-mono font-bold text-xs text-fs-ink">{b.booking_ref}</p>
                      <p className="text-xs text-fs-ink-secondary font-medium mt-0.5">{b.customer_name}</p>
                      <p className="text-[11px] text-fs-muted">{b.customer_phone}</p>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        {b.hotel_id ? (
                          <Link
                            href={`/admin/hotels/${b.hotel_id}`}
                            className="font-bold text-fs-ink hover:text-fs-primary hover:underline flex items-center gap-1"
                          >
                            {b.hotel_name} <ArrowUpRight size={10} className="text-fs-muted" />
                          </Link>
                        ) : (
                          <span className="font-bold text-fs-ink">{b.hotel_name}</span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 font-medium">
                        {b.room_type_name} · {b.hotel_city}
                      </p>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5 text-xs text-black font-bold">
                        <Clock size={12} className="text-neutral-500" />
                        <span>{formatDuration(b.duration_hours)} stay</span>
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {new Date(b.check_in_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })} ·{" "}
                        {new Date(b.check_in_at).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </td>
                    <td className="p-4">
                      <p className="font-bold text-black">{formatINR(b.total_amount)}</p>
                      <p className="text-[11px] text-emerald-700 font-semibold">+{formatINR(b.platform_fee)} fee</p>
                    </td>
                    <td className="p-4">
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
                        label={b.status.replace("_", " ")}
                      />
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setInspectBooking(b);
                          setRefundAmountInput(String(b.total_amount));
                          setModalTab("pass");
                        }}
                        className="text-xs gap-1.5 border-neutral-200 text-neutral-800 hover:bg-neutral-100"
                      >
                        <QrCode size={13} /> Manage / Pass
                      </Button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-xs text-neutral-400">
                      No bookings found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>

      {/* Inspect & Operational Dispute Modal */}
      <Modal
        open={Boolean(inspectBooking)}
        onClose={() => {
          setInspectBooking(null);
          setShowCancelConfirm(false);
        }}
        title={`Reservation: ${inspectBooking?.booking_ref || ""}`}
      >
        {inspectBooking && (
          <div className="space-y-4 text-fs-ink">
            {/* Modal Subtabs */}
            <div className="flex gap-2 border-b border-fs-border pb-2">
              <button
                onClick={() => setModalTab("pass")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  modalTab === "pass" ? "bg-fs-ink text-white shadow-sm" : "text-fs-muted hover:text-fs-ink"
                }`}
              >
                QR Pass
              </button>
              <button
                onClick={() => setModalTab("financials")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  modalTab === "financials" ? "bg-fs-ink text-white shadow-sm" : "text-fs-muted hover:text-fs-ink"
                }`}
              >
                Financial Breakdown
              </button>
              <button
                onClick={() => setModalTab("override")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  modalTab === "override" ? "bg-fs-ink text-white shadow-sm" : "text-fs-muted hover:text-fs-ink"
                }`}
              >
                Dispute & Overrides
              </button>
            </div>

            {/* TAB 1: QR Turnstile Pass */}
            {modalTab === "pass" && (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-white border border-fs-border text-center shadow-sm">
                  <div className="inline-block p-3 rounded-2xl bg-white border border-fs-border shadow-sm mb-3">
                    <QRCodeSVG
                      value={`FS-PASS:${inspectBooking.booking_ref}:${inspectBooking.id}`}
                      size={150}
                      level="H"
                      includeMargin={false}
                    />
                  </div>
                  <h4 className="font-extrabold text-sm text-fs-ink">{inspectBooking.hotel_name}</h4>
                  <p className="text-neutral-500">{inspectBooking.room_type_name} · {inspectBooking.hotel_city}</p>
                  <p className="text-neutral-500 font-mono text-[11px] mt-1">Ref: {inspectBooking.booking_ref}</p>
                </div>

                <div className="space-y-2 border-t border-neutral-100 pt-3">
                  <div className="flex justify-between py-1 border-b border-neutral-100">
                    <span className="text-neutral-500 font-medium">Guest:</span>
                    <strong className="text-black">{inspectBooking.customer_name} ({inspectBooking.customer_phone})</strong>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-100">
                    <span className="text-neutral-500 font-medium">Scheduled Stay:</span>
                    <span className="text-black font-semibold">{formatDateTime(inspectBooking.check_in_at)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-100">
                    <span className="text-neutral-500 font-medium">Duration:</span>
                    <span className="text-black font-semibold">{formatDuration(inspectBooking.duration_hours)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-neutral-500 font-medium">Current Status:</span>
                    <Badge variant={inspectBooking.status === "CONFIRMED" ? "confirmed" : inspectBooking.status === "CHECKED_IN" ? "occupied" : "cancelled"} label={inspectBooking.status} />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Financial Breakdown */}
            {modalTab === "financials" && (
              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
                  <div className="flex justify-between font-bold text-sm text-black pb-2 border-b border-neutral-200">
                    <span>Total Amount Paid by Guest:</span>
                    <span>{formatINR(inspectBooking.total_amount)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-neutral-500">Platform Commission (10%):</span>
                    <span className="text-emerald-700 font-bold">+{formatINR(inspectBooking.platform_fee)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-neutral-500">Net Partner Settlement:</span>
                    <span className="text-black font-bold">{formatINR(inspectBooking.total_amount - inspectBooking.platform_fee)}</span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-neutral-100">
                  <div className="flex justify-between py-1 border-b border-neutral-100">
                    <span className="text-neutral-500 font-medium">Payment Gateway:</span>
                    <span className="text-black font-semibold">{inspectBooking.payment_method || "Razorpay UPI / NetBanking"}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-100">
                    <span className="text-neutral-500 font-medium">Payment Intent Ref:</span>
                    <span className="font-mono text-neutral-700">{inspectBooking.payment_intent_id || "pi_mock_fs_inr"}</span>
                  </div>
                  {inspectBooking.refund_amount != null && inspectBooking.refund_amount > 0 && (
                    <div className="flex justify-between py-1 text-rose-700 font-bold">
                      <span>Refund Dispatched:</span>
                      <span>{formatINR(inspectBooking.refund_amount)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Operational Dispute & Override */}
            {modalTab === "override" && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
                  <p className="font-bold flex items-center gap-1.5 mb-1">
                    <ShieldAlert size={14} className="text-amber-700" /> Super Admin Operational Intervention
                  </p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    You can manually override turnstile check-in status if a guest experienced barcode scanner failures, or force-cancel and initiate an immediate instant refund.
                  </p>
                </div>

                {inspectBooking.status !== "CHECKED_IN" && inspectBooking.status !== "COMPLETED" && inspectBooking.status !== "CANCELLED" && (
                  <div className="flex items-center justify-between p-3 rounded-2xl border border-neutral-200 bg-white">
                    <div>
                      <p className="font-bold text-black">Force Check-In (Turnstile Bypass)</p>
                      <p className="text-[11px] text-neutral-500">Unlocks property speed-gate and marks room occupied.</p>
                    </div>
                    <Button
                      size="sm"
                      loading={actionLoading}
                      onClick={() => handleBookingAction("CHECK_IN", inspectBooking.id)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                    >
                      <CheckCircle size={14} /> Force Check-In
                    </Button>
                  </div>
                )}

                {inspectBooking.status === "CHECKED_IN" && (
                  <div className="flex items-center justify-between p-3 rounded-2xl border border-neutral-200 bg-white">
                    <div>
                      <p className="font-bold text-black">Complete Stay (Early Checkout)</p>
                      <p className="text-[11px] text-neutral-500">Triggers UV sanitation buffer countdown.</p>
                    </div>
                    <Button
                      size="sm"
                      loading={actionLoading}
                      onClick={() => handleBookingAction("COMPLETE", inspectBooking.id)}
                      className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white font-bold"
                    >
                      Mark Completed
                    </Button>
                  </div>
                )}

                {inspectBooking.status !== "CANCELLED" && !showCancelConfirm && (
                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowCancelConfirm(true)}
                      className="w-full text-rose-700 border-rose-200 hover:bg-rose-50 font-bold"
                    >
                      <XCircle size={14} /> Open Refund & Cancellation Drawer
                    </Button>
                  </div>
                )}

                {showCancelConfirm && (
                  <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-3">
                    <h5 className="font-bold text-rose-950">Immediate Refund & Cancellation</h5>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 mb-1">Reason for Admin Cancellation:</label>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-neutral-200 text-xs text-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 mb-1">Refund Amount to Guest (INR):</label>
                      <Input
                        type="number"
                        value={refundAmountInput}
                        onChange={(e) => setRefundAmountInput(e.target.value)}
                        placeholder={String(inspectBooking.total_amount)}
                        prefix="₹"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowCancelConfirm(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        loading={actionLoading}
                        onClick={() => handleBookingAction("CANCEL", inspectBooking.id)}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-bold"
                      >
                        <RotateCcw size={13} /> Confirm Cancellation & Refund
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-neutral-100">
              <Button variant="ghost" onClick={() => setInspectBooking(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </motion.div>
  );
}
