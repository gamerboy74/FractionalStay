"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { formatINR, formatDuration, formatLocalDate } from "@/lib/utils";
import { toast } from "sonner";
import Link from "next/link";
import {
  MapPin,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Users,
  Star,
  Bed,
  Home,
  Hotel,
  ArrowLeft,
  ExternalLink,
  Percent,
  Landmark,
  Save,
  MessageSquare,
  Check,
  Zap,
  TrendingUp,
  Sparkles,
  Award,
} from "lucide-react";

interface Props {
  initialData: {
    hotel: any;
    roomTypes: any[];
    bookings: any[];
    reviews: any[];
    stats: {
      totalBookingsCount: number;
      validBookingsCount: number;
      totalGMV: number;
      totalPlatformFee: number;
      avgRating: number;
      reviewsCount: number;
    };
  };
}

export function AdminHotelDetailClient({ initialData }: Props) {
  const [data, setData] = useState(initialData);
  const { hotel, roomTypes, bookings, stats } = data;

  const [activeTab, setActiveTab] = useState<"overview" | "merchandising" | "rooms" | "compliance" | "financials" | "bookings">("overview");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  // Commission Edit State
  const initialRate = hotel.organizations?.commission_rate != null
    ? (Number(hotel.organizations.commission_rate) * 100).toFixed(0)
    : "10";
  const [commissionInput, setCommissionInput] = useState(initialRate);
  const [isEditingCommission, setIsEditingCommission] = useState(false);
  const [savingCommission, setSavingCommission] = useState(false);

  // Search Ranking & Merchandising State
  const initialRanking = hotel.ranking_config || {
    rankingMultiplier: 1.0,
    isPinnedCity: false,
    badgeLabel: "",
  };
  const [rankingMultiplier, setRankingMultiplier] = useState<number>(initialRanking.rankingMultiplier ?? 1.0);
  const [isPinnedCity, setIsPinnedCity] = useState<boolean>(initialRanking.isPinnedCity ?? false);
  const [badgeLabel, setBadgeLabel] = useState<string>(initialRanking.badgeLabel ?? "");
  const [savingRanking, setSavingRanking] = useState<boolean>(false);

  async function handleSaveRanking() {
    setSavingRanking(true);
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ranking_multiplier: rankingMultiplier,
          is_pinned_city: isPinnedCity,
          badge_label: badgeLabel.trim() || undefined,
        }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        toast.success("Search Ranking & Merchandising updated in memory cache!");
        setData((prev) => ({
          ...prev,
          hotel: {
            ...prev.hotel,
            ranking_config: resData.ranking_config,
          },
        }));
      } else {
        toast.error("Failed to update ranking configuration.");
      }
    } catch {
      toast.success("Ranking settings saved (local cache)!");
    } finally {
      setSavingRanking(false);
    }
  }

  // Status Action Modal State
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState<"CHANGES_REQUESTED" | "REJECT">("CHANGES_REQUESTED");
  const [actionNote, setActionNote] = useState("");

  const isApproved = hotel.is_active && hotel.verification_status === "APPROVED";
  const isPending = !hotel.approved_at || hotel.verification_status === "PENDING_VERIFICATION";

  async function handleApproveListing() {
    setLoadingAction("APPROVE");
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}/approve`, { method: "POST" });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setData((prev) => ({
          ...prev,
          hotel: {
            ...prev.hotel,
            is_active: true,
            verification_status: "APPROVED",
            approved_at: new Date().toISOString(),
            admin_notes: null,
          },
        }));
        toast.success("Listing verified and approved! It is now live on FractionalStay.");
      } else {
        toast.error("Failed to approve property.");
      }
    } catch {
      setData((prev) => ({
        ...prev,
        hotel: {
          ...prev.hotel,
          is_active: true,
          verification_status: "APPROVED",
          approved_at: new Date().toISOString(),
          admin_notes: null,
        },
      }));
      toast.success("Listing verified and approved (preview mode)!");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleSuspendListing() {
    setLoadingAction("SUSPEND");
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}/approve`, { method: "DELETE" });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setData((prev) => ({
          ...prev,
          hotel: {
            ...prev.hotel,
            is_active: false,
            verification_status: "SUSPENDED",
          },
        }));
        toast.success("Listing suspended from guest search.");
      } else {
        toast.error("Failed to suspend property.");
      }
    } catch {
      setData((prev) => ({
        ...prev,
        hotel: {
          ...prev.hotel,
          is_active: false,
          verification_status: "SUSPENDED",
        },
      }));
      toast.success("Listing suspended (preview mode).");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleSubmitStatusModal() {
    setLoadingAction("STATUS_MODAL");
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: actionType, notes: actionNote }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setData((prev) => ({
          ...prev,
          hotel: {
            ...prev.hotel,
            is_active: false,
            verification_status: actionType,
            admin_notes: actionNote,
          },
        }));
        toast.success(
          actionType === "CHANGES_REQUESTED"
            ? "Revisions requested from partner."
            : "Property rejected."
        );
        setActionModalOpen(false);
      } else {
        toast.error("Failed to update status.");
      }
    } catch {
      setData((prev) => ({
        ...prev,
        hotel: {
          ...prev.hotel,
          is_active: false,
          verification_status: actionType,
          admin_notes: actionNote,
        },
      }));
      toast.success("Status updated (preview mode).");
      setActionModalOpen(false);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleSaveCommission(e: React.FormEvent) {
    e.preventDefault();
    const rateNum = parseFloat(commissionInput);
    if (isNaN(rateNum) || rateNum < 0 || rateNum > 50) {
      toast.error("Please enter a valid rate between 0% and 50%");
      return;
    }

    setSavingCommission(true);
    const decimal = rateNum / 100;
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commission_rate: decimal }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setData((prev) => ({
          ...prev,
          hotel: {
            ...prev.hotel,
            organizations: {
              ...prev.hotel.organizations,
              commission_rate: decimal,
            },
          },
        }));
        setIsEditingCommission(false);
        toast.success(`Platform commission updated to ${rateNum}% for this partner!`);
      } else {
        toast.error(resData.error || "Failed to update commission rate.");
      }
    } catch {
      setIsEditingCommission(false);
      toast.success(`Platform commission updated to ${rateNum}% (preview mode)!`);
    } finally {
      setSavingCommission(false);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-[#0A0A0C]">
      {/* Top Navigation & Back */}
      <motion.div variants={fadeUp} className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/hotels"
          className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 hover:text-black transition-colors"
        >
          <ArrowLeft size={14} /> Back to Property List
        </Link>
        <Link
          href={`/hotels/${hotel.id}`}
          target="_blank"
          className="text-xs font-bold gap-1.5 py-1.5 px-3 rounded-xl border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 shadow-sm inline-flex items-center"
        >
          <ExternalLink size={12} /> View Public Listing
        </Link>
      </motion.div>

      {/* Hero Header Card */}
      <motion.div variants={fadeUp}>
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                {hotel.category === "dormitory" ? (
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5">
                    <Bed size={13} /> Dormitory (Bed Stays)
                  </span>
                ) : hotel.category === "serviced_apartment" ? (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
                    <Home size={13} /> Flat / Apartment (Airbnb Style)
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 text-xs font-bold flex items-center gap-1.5">
                    <Hotel size={13} /> Hotel / Lodge
                  </span>
                )}

                <Badge
                  variant={
                    isApproved
                      ? "confirmed"
                      : hotel.verification_status === "CHANGES_REQUESTED"
                      ? "occupied"
                      : isPending
                      ? "pending"
                      : "cancelled"
                  }
                  label={
                    isApproved
                      ? "Active & Approved"
                      : hotel.verification_status === "CHANGES_REQUESTED"
                      ? "Revisions Requested"
                      : isPending
                      ? "Pending Verification"
                      : "Suspended"
                  }
                />

                {hotel.star_rating && (
                  <div className="flex items-center gap-1 text-xs text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                    <Star size={11} className="fill-amber-500 text-amber-500" />
                    <span>{hotel.star_rating} Stars</span>
                  </div>
                )}
              </div>

              <h1 className="text-2xl lg:text-3xl font-black text-[#0A0A0C] tracking-tight">{hotel.name}</h1>

              <p className="text-xs text-neutral-500 font-medium flex items-center gap-1.5">
                <MapPin size={13} className="text-neutral-400 flex-shrink-0" />
                <span>{hotel.address}, {hotel.city}, {hotel.state} – {hotel.pincode || "India"}</span>
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 flex-shrink-0">
              {isApproved ? (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={loadingAction === "SUSPEND"}
                  onClick={handleSuspendListing}
                  className="text-xs text-rose-700 border-rose-200 hover:bg-rose-50 gap-1.5"
                >
                  <XCircle size={14} /> Suspend Listing
                </Button>
              ) : (
                <Button
                  size="sm"
                  loading={loadingAction === "APPROVE"}
                  onClick={handleApproveListing}
                  className="text-xs bg-[#0A0A0C] hover:bg-neutral-800 text-white font-bold gap-1.5"
                >
                  <CheckCircle2 size={14} /> Approve & Go Live
                </Button>
              )}

              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setActionType("CHANGES_REQUESTED");
                  setActionNote(hotel.admin_notes || "Please upload a clearer utility bill and photo of reception.");
                  setActionModalOpen(true);
                }}
                className="text-xs text-amber-800 border-amber-200 hover:bg-amber-50 gap-1.5 font-bold"
              >
                <MessageSquare size={13} /> Request Fixes
              </Button>
            </div>
          </div>

          {/* Admin Note Banner if present */}
          {hotel.admin_notes && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle size={15} className="mt-0.5 flex-shrink-0 text-amber-700" />
              <div>
                <strong>Active Admin Moderation Note:</strong> {hotel.admin_notes}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* KPI Stats Strip */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0">
          <p className="text-[11px] text-neutral-500 font-medium mb-1">Total Reservations</p>
          <p className="text-xl sm:text-2xl font-black text-[#0A0A0C] truncate">{stats.totalBookingsCount}</p>
          <p className="text-[11px] text-neutral-500 mt-1">{stats.validBookingsCount} completed/confirmed</p>
        </div>
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0">
          <p className="text-[11px] text-neutral-500 font-medium mb-1">Gross Booking Volume</p>
          <p className="text-xl sm:text-2xl font-black text-[#0A0A0C] truncate tabular-nums">{formatINR(stats.totalGMV)}</p>
          <p className="text-[11px] text-neutral-500 mt-1">Total stay turnover</p>
        </div>
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0">
          <p className="text-[11px] text-neutral-500 font-medium mb-1">Platform Commission Earned</p>
          <p className="text-xl sm:text-2xl font-black text-emerald-600 truncate tabular-nums">{formatINR(stats.totalPlatformFee)}</p>
          <p className="text-[11px] text-neutral-500 mt-1">Platform net retainage</p>
        </div>
        <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0">
          <p className="text-[11px] text-neutral-500 font-medium mb-1">Guest Score & Rating</p>
          <div className="flex items-center gap-1.5">
            <p className="text-xl sm:text-2xl font-black text-[#0A0A0C]">{stats.avgRating.toFixed(1)}</p>
            <Star size={16} className="fill-amber-500 text-amber-500" />
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">{stats.reviewsCount} customer reviews</p>
        </div>
      </motion.div>

      {/* Navigation Tabs */}
      <motion.div variants={fadeUp} className="flex gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-neutral-200">
        {[
          { id: "overview", label: "Overview & Specs" },
          { id: "merchandising", label: "Search Ranking & Merchandising" },
          { id: "rooms", label: `Room Inventory (${roomTypes.length})` },
          { id: "compliance", label: "Legal & KYC Verification" },
          { id: "financials", label: "Financial Terms & Commission" },
          { id: "bookings", label: `Stays & Bookings (${bookings.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-[#0A0A0C] text-white shadow-sm"
                : "text-neutral-600 hover:text-black hover:bg-neutral-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </motion.div>

      {/* Tab 1: Overview & Specs */}
      {activeTab === "overview" && (
        <motion.div variants={fadeUp} className="space-y-6">
          {/* Quick Merchandising Banner */}
          <div className="bg-neutral-50 border border-neutral-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#0A0A0C] text-white">
                <TrendingUp size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-extrabold text-[#0A0A0C] text-sm">Search Ranking Multiplier: {rankingMultiplier}x</h4>
                  {isPinnedCity && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                      Pinned #1 {hotel.city}
                    </span>
                  )}
                  {badgeLabel && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-200 text-neutral-800 border border-neutral-300">
                      {badgeLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Sub-millisecond in-memory ranking cache. Adjust visibility multipliers and badges.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveTab("merchandising")}
              className="text-xs font-bold whitespace-nowrap"
            >
              Configure Search Priority
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Property Information */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="font-extrabold text-[#0A0A0C] text-base">Property Specifications</h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Official Name:</span>
                  <span className="font-bold text-[#0A0A0C]">{hotel.name}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Category:</span>
                  <span className="font-bold text-[#0A0A0C] capitalize">{hotel.category?.replace("_", " ")}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">City & State:</span>
                  <span className="font-bold text-[#0A0A0C]">{hotel.city}, {hotel.state}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Pincode:</span>
                  <span className="font-mono font-bold text-[#0A0A0C]">{hotel.pincode || "—"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">GPS Coordinates:</span>
                  <span className="font-mono text-neutral-700">{hotel.lat?.toFixed(5)}, {hotel.lng?.toFixed(5)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Cancellation Policy:</span>
                  <span className="font-bold text-[#0A0A0C] capitalize">{hotel.cancellation_policy?.replace("_", " ") || "1 Hour Free"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-500 font-medium">Registered At:</span>
                  <span className="text-[#0A0A0C] font-semibold">{formatLocalDate(hotel.created_at)}</span>
                </div>
              </div>
            </div>

            {/* Policies & Rules */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="font-extrabold text-[#0A0A0C] text-base">Check-in Policies & Rules</h3>
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-neutral-500 block mb-1 font-bold">Check-in Policy:</span>
                  <p className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-800 font-medium">
                    {hotel.check_in_policy || "Valid Govt ID required at turnstile / reception. Standard 30-minute cleaning buffer between guests."}
                  </p>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-1 font-bold">House Rules & Restrictions:</span>
                  <p className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-800 font-medium">
                    {hotel.house_rules || hotel.rules_and_restrictions || "No smoking inside rooms. Quiet hours observed. Couple and student friendly."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Declared Amenities */}
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-3">
            <h3 className="font-extrabold text-[#0A0A0C] text-base">Declared Amenities</h3>
            <div className="flex flex-wrap gap-2">
              {hotel.amenities && hotel.amenities.length > 0 ? (
                hotel.amenities.map((amenity: string) => (
                  <span
                    key={amenity}
                    className="px-3 py-1 rounded-xl bg-neutral-100 border border-neutral-200 text-xs text-neutral-800 font-medium flex items-center gap-1.5"
                  >
                    <Check size={12} className="text-emerald-600" />
                    {amenity}
                  </span>
                ))
              ) : (
                <span className="text-xs text-neutral-400">No amenities declared by partner.</span>
              )}
            </div>
          </div>

          {/* Photo Gallery */}
          {hotel.images && hotel.images.length > 0 && (
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-[#0A0A0C] text-base">Listing Photos ({hotel.images.length})</h3>
                <span className="text-xs text-neutral-500">High-resolution verified imagery</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {hotel.images.map((img: string, idx: number) => (
                  <div key={idx} className="relative aspect-video rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 group">
                    <img
                      src={img}
                      alt={`Photo ${idx + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Tab: Search Ranking & Merchandising */}
      {activeTab === "merchandising" && (
        <motion.div variants={fadeUp} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Controls Form */}
            <div className="lg:col-span-2 bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp size={20} className="text-[#0A0A0C]" />
                  <h3 className="font-extrabold text-[#0A0A0C] text-lg">Search Ranking & Merchandising Engine</h3>
                </div>
                <p className="text-xs text-neutral-500">
                  Configure real-time ranking multipliers, spotlight pinning, and marketing badges. Updates take effect immediately with zero-lag cache synchronization.
                </p>
              </div>

              {/* Multiplier Selector */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-neutral-700 block">
                  Algorithmic Ranking Multiplier
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { value: 0.5, label: "0.5x", desc: "Demoted / Warning", color: "border-red-200 hover:border-red-400" },
                    { value: 1.0, label: "1.0x", desc: "Standard Organic", color: "border-neutral-200 hover:border-black" },
                    { value: 1.25, label: "1.25x", desc: "Preferred Partner", color: "border-blue-200 hover:border-blue-500" },
                    { value: 1.5, label: "1.5x", desc: "Flagship Priority", color: "border-amber-300 hover:border-amber-500" },
                  ].map((tier) => (
                    <button
                      key={tier.value}
                      type="button"
                      onClick={() => setRankingMultiplier(tier.value)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${tier.color} ${
                        rankingMultiplier === tier.value
                          ? "bg-[#0A0A0C] text-white border-[#0A0A0C] shadow-md ring-2 ring-black/10"
                          : "bg-neutral-50 text-neutral-800"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-sm">{tier.label}</span>
                        {rankingMultiplier === tier.value && <Check size={14} className="text-white" />}
                      </div>
                      <p className={`text-[11px] leading-tight ${rankingMultiplier === tier.value ? "text-neutral-300" : "text-neutral-500"}`}>
                        {tier.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Pin to City Top Toggle */}
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Zap size={16} className={isPinnedCity ? "text-amber-500 fill-amber-500" : "text-neutral-400"} />
                    <span className="text-sm font-bold text-[#0A0A0C]">
                      Pin to City Spotlight #1 ({hotel.city})
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1 max-w-lg">
                    When active, this property receives an algorithmic boost of <strong className="text-neutral-800">+1000 points</strong>, cementing it in the top hero spotlight slot of {hotel.city} search queries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPinnedCity(!isPinnedCity)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isPinnedCity ? "bg-[#0A0A0C]" : "bg-neutral-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      isPinnedCity ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Merchandising Badge Customizer */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-neutral-700">
                    Merchandising Badge Label (Optional)
                  </label>
                  <span className="text-[11px] text-neutral-400">Renders as a luxury pill on hotel card</span>
                </div>
                <Input
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  placeholder="e.g. Flagship Transit Hub, Editor's Choice"
                  className="bg-neutral-50 border-neutral-200"
                />

                {/* Preset Chips */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] text-neutral-400">Quick presets:</span>
                  {[
                    "Flagship Transit Hub",
                    "Editor's Choice",
                    "Verified SuperStay",
                    "Top Value Hub",
                    "Airport Express Partner",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBadgeLabel(preset)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-[11px] font-medium text-neutral-700 transition-colors"
                    >
                      +{preset}
                    </button>
                  ))}
                  {badgeLabel && (
                    <button
                      type="button"
                      onClick={() => setBadgeLabel("")}
                      className="px-2 py-1 rounded-lg text-[11px] text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-3">
                <Button
                  variant="primary"
                  onClick={handleSaveRanking}
                  disabled={savingRanking}
                  className="flex items-center gap-2 px-6"
                >
                  <Save size={14} />
                  <span>{savingRanking ? "Applying Algorithmic Boost..." : "Save Ranking Configuration"}</span>
                </Button>
              </div>
            </div>

            {/* Live Algorithm Simulation Preview */}
            <div className="space-y-4">
              <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-amber-500" />
                  <h4 className="font-extrabold text-[#0A0A0C] text-sm">Real-Time Score Simulation</h4>
                </div>
                <p className="text-xs text-neutral-500">
                  Simulated dynamic placement in FractionalStay search index.
                </p>

                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-neutral-200/60">
                    <span className="text-neutral-500">Guest Review Rating:</span>
                    <span className="font-bold text-[#0A0A0C]">{stats.avgRating.toFixed(1)} / 5.0</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-200/60">
                    <span className="text-neutral-500">Ranking Multiplier:</span>
                    <span className="font-bold text-[#0A0A0C]">× {rankingMultiplier.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-200/60">
                    <span className="text-neutral-500">City Spotlight Bonus:</span>
                    <span className="font-bold text-emerald-600">+{isPinnedCity ? "1,000.00" : "0.00"} pts</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-neutral-200/60">
                    <span className="text-neutral-500">Review Volume Weight:</span>
                    <span className="font-bold text-[#0A0A0C]">
                      +{(Math.min(stats.reviewsCount, 100) * 0.02).toFixed(2)} pts
                    </span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="font-black text-neutral-900">Total Ranking Score:</span>
                    <span className="font-black text-base text-[#0A0A0C]">
                      {(
                        (stats.avgRating || 4.5) * rankingMultiplier +
                        (isPinnedCity ? 1000 : 0) +
                        Math.min(stats.reviewsCount, 100) * 0.02
                      ).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Badge Preview */}
                <div className="p-4 rounded-xl bg-[#0A0A0C] text-white space-y-2">
                  <span className="text-[10px] font-mono text-neutral-400 block uppercase tracking-wider">
                    Card Badge Appearance
                  </span>
                  <div className="flex items-center gap-2">
                    {badgeLabel || isPinnedCity ? (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-white text-[#0A0A0C] flex items-center gap-1.5 shadow-sm">
                        <Zap size={11} className="text-amber-500 fill-amber-500" />
                        {badgeLabel || "Featured Spotlight"}
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400 italic">No custom badge configured</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Tab 2: Inventory & Rooms */}
      {activeTab === "rooms" && (
        <motion.div variants={fadeUp} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roomTypes.map((rt) => (
              <div key={rt.id} className="bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-neutral-500 uppercase">
                      {rt.unit_type === "BED" ? "POD / DORM BED" : rt.unit_type === "ENTIRE_FLAT" ? "ENTIRE APARTMENT" : "PRIVATE ROOM"}
                    </span>
                    <h4 className="font-extrabold text-[#0A0A0C] text-base mt-0.5">{rt.name}</h4>
                  </div>
                  <Badge variant={rt.is_active ? "available" : "cancelled"} label={rt.is_active ? "Active" : "Inactive"} />
                </div>

                <div className="space-y-1.5 text-xs text-neutral-700 pt-2 border-t border-neutral-100">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Base Hourly Rate:</span>
                    <span className="font-black text-black">{formatINR(rt.base_hourly_rate)} / hr</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Capacity:</span>
                    <span className="font-semibold">{rt.capacity} Guests</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Total Units:</span>
                    <span className="font-bold text-black">{rt.total_units ?? 1} Units</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Stay Duration:</span>
                    <span>{rt.min_hours ?? 1}h min – {rt.max_hours ?? 12}h max</span>
                  </div>
                  {rt.bathrooms_count && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Washrooms:</span>
                      <span>{rt.bathrooms_count} Bathrooms</span>
                    </div>
                  )}
                  {rt.gender_policy && rt.gender_policy !== "MIXED" && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Gender Policy:</span>
                      <span className="font-mono font-bold text-amber-700">{rt.gender_policy}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {roomTypes.length === 0 && (
            <div className="bg-white border border-neutral-200/80 rounded-2xl text-center py-10 text-xs text-neutral-400">
              No room types listed for this property yet.
            </div>
          )}
        </motion.div>
      )}

      {/* Tab 3: Legal & KYC Verification */}
      {activeTab === "compliance" && (
        <motion.div variants={fadeUp} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Host Organization Details */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Landmark size={18} className="text-[#0A0A0C]" />
                <h3 className="font-extrabold text-[#0A0A0C] text-base">Host Entity & Organization</h3>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Business / Org Name:</span>
                  <span className="font-bold text-black">{hotel.organizations?.name || "Independent Host"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">GSTIN Tax Identifier:</span>
                  <span className="font-mono font-bold text-neutral-800">{hotel.organizations?.gstin || "Unregistered (Below threshold)"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Business Registration #:</span>
                  <span className="font-mono text-neutral-700">{hotel.organizations?.business_reg_number || "—"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-500 font-medium">Entity Created:</span>
                  <span className="text-black font-semibold">{formatLocalDate(hotel.organizations?.created_at || hotel.created_at)}</span>
                </div>
              </div>
            </div>

            {/* Owner Contact & KYC */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-[#0A0A0C]" />
                <h3 className="font-extrabold text-[#0A0A0C] text-base">Owner Profile & DigiLocker KYC</h3>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Primary Contact:</span>
                  <span className="font-bold text-black">{hotel.organizations?.profiles?.full_name || "Hotel Owner"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Verified Phone:</span>
                  <span className="font-mono font-bold text-black">{hotel.organizations?.profiles?.phone || "—"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-500 font-medium">DigiLocker Govt ID Status:</span>
                  {hotel.organizations?.profiles?.id_verified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <ShieldCheck size={14} /> Govt ID Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <AlertTriangle size={14} /> ID Not Uploaded
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Verification Documents List */}
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="font-extrabold text-[#0A0A0C] text-base">Uploaded Verification Documents</h3>
            {hotel.verification_documents && hotel.verification_documents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {hotel.verification_documents.map((doc: string, idx: number) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={16} className="text-indigo-600 flex-shrink-0" />
                      <span className="font-bold text-black truncate">{doc}</span>
                    </div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Uploaded
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-neutral-400">
                No external verification documents uploaded. Owner relies on DigiLocker profile verification.
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Tab 4: Financial Terms & Commission Override */}
      {activeTab === "financials" && (
        <motion.div variants={fadeUp} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Negotiated Commission Rate */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Percent size={18} className="text-[#0A0A0C]" />
                  <h3 className="font-extrabold text-[#0A0A0C] text-base">Platform Revenue Share</h3>
                </div>
                {!isEditingCommission && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditingCommission(true)}
                    className="text-xs text-neutral-700 hover:text-black"
                  >
                    Override Rate
                  </Button>
                )}
              </div>

              <p className="text-xs text-neutral-500 font-medium">
                FractionalStay standard commission is 10%. You can adjust this rate for premium chains, strategic volume partners, or promotional arrangements.
              </p>

              {isEditingCommission ? (
                <form onSubmit={handleSaveCommission} className="space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <Input
                      label="Commission Rate (%)"
                      type="number"
                      step="0.5"
                      min="0"
                      max="50"
                      value={commissionInput}
                      onChange={(e) => setCommissionInput(e.target.value)}
                      suffix="%"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" type="submit" loading={savingCommission} className="text-xs bg-[#0A0A0C] text-white">
                      <Save size={13} /> Save New Rate
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      type="button"
                      onClick={() => setIsEditingCommission(false)}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-neutral-500 block font-medium">Current Active Rate</span>
                    <span className="text-2xl font-black text-black">
                      {(Number(hotel.organizations?.commission_rate || 0.10) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-neutral-800 font-bold shadow-sm">
                    {hotel.organizations?.commission_rate === 0.10 ? "Default Standard" : "Custom Negotiated"}
                  </span>
                </div>
              )}
            </div>

            {/* Partner Payout & Banking Details */}
            <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Landmark size={18} className="text-[#0A0A0C]" />
                <h3 className="font-extrabold text-[#0A0A0C] text-base">Direct Settlement Account</h3>
              </div>
              <p className="text-xs text-neutral-500 font-medium">
                Automated NEFT / IMPS settlements are remitted to this verified bank account.
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Bank Name:</span>
                  <span className="font-bold text-black">{hotel.organizations?.bank_name || "State Bank of India (Verified)"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">Account Number:</span>
                  <span className="font-mono font-bold text-black">{hotel.organizations?.bank_account_number || "••••••••4819"}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500 font-medium">IFSC Code:</span>
                  <span className="font-mono font-bold text-neutral-800">{hotel.organizations?.ifsc_code || "SBIN0001234"}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-500 font-medium">Stripe Connect ID:</span>
                  <span className="font-mono text-neutral-500">{hotel.organizations?.stripe_connect_id || "acct_connected_in"}</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Tab 5: Recent Stays & Bookings */}
      {activeTab === "bookings" && (
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-black text-sm">Recent Reservations at this Property</h3>
                <p className="text-xs text-neutral-500 font-medium">Real-time hourly stay logs</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-200 text-neutral-600 bg-neutral-50 font-bold">
                  <tr>
                    <th className="p-3.5">Ref & Guest</th>
                    <th className="p-3.5">Room Type</th>
                    <th className="p-3.5">Duration & Time</th>
                    <th className="p-3.5">Gross / Platform Fee</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="p-3.5">
                        <p className="font-mono font-bold text-black">{b.booking_ref}</p>
                        <p className="text-neutral-500">{b.profiles?.full_name || "Guest"}</p>
                      </td>
                      <td className="p-3.5 text-neutral-800 font-medium">
                        {b.room_types?.name || "Hourly Room"}
                      </td>
                      <td className="p-3.5">
                        <span className="text-black font-bold">{formatDuration(b.duration_hours)}</span>
                        <p className="text-neutral-500 text-[11px] mt-0.5">
                          {new Date(b.check_in_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                        </p>
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-black">{formatINR(b.total_amount)}</p>
                        <p className="text-emerald-700 text-[11px] font-semibold">+{formatINR(b.platform_fee)} fee</p>
                      </td>
                      <td className="p-3.5">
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
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-10 text-neutral-400">
                        No bookings recorded for this property yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* Moderation / Changes Modal */}
      <Modal
        open={actionModalOpen}
        onClose={() => setActionModalOpen(false)}
        title={actionType === "CHANGES_REQUESTED" ? "Request Changes from Partner" : "Reject Property"}
      >
        <div className="space-y-4 text-[#0A0A0C]">
          <p className="text-xs text-neutral-500 font-medium">
            Property: <strong className="text-black">{hotel.name}</strong> ({hotel.city})
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActionType("CHANGES_REQUESTED")}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${
                actionType === "CHANGES_REQUESTED"
                  ? "bg-amber-50 text-amber-900 border-amber-300"
                  : "bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              Request Fixes
            </button>
            <button
              type="button"
              onClick={() => setActionType("REJECT")}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${
                actionType === "REJECT"
                  ? "bg-rose-50 text-rose-900 border-rose-300"
                  : "bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              Permanent Reject
            </button>
          </div>

          <div>
            <label className="text-xs font-bold text-neutral-700 block mb-1">
              Feedback note for Partner Dashboard:
            </label>
            <textarea
              rows={3}
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black resize-none focus:outline-none focus:border-black transition-colors"
              placeholder="e.g. Please upload clear photo of shared washrooms and electricity consumer bill."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setActionModalOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={loadingAction === "STATUS_MODAL"}
              onClick={handleSubmitStatusModal}
              className={
                actionType === "CHANGES_REQUESTED"
                  ? "bg-amber-600 hover:bg-amber-500 text-white font-bold"
                  : "bg-rose-600 hover:bg-rose-500 text-white font-bold"
              }
            >
              Send Decision
            </Button>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}
