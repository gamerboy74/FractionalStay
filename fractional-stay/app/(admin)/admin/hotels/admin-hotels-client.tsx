"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { formatLocalDate, formatINR } from "@/lib/utils";
import {
  CheckCircle,
  XCircle,
  Search,
  Bed,
  Home,
  Hotel,
  AlertTriangle,
  FileText,
  MapPin,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export function AdminHotelsClient({ hotels: initialHotels }: { hotels: any[] }) {
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get("filter");
  const initialFilter = (["all", "pending", "active", "changes"].includes(urlFilter || "") ? urlFilter : "all") as
    | "all"
    | "pending"
    | "active"
    | "changes";

  const [hotels, setHotels] = useState(initialHotels);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "active" | "changes">(initialFilter);

  useEffect(() => {
    if (urlFilter && ["all", "pending", "active", "changes"].includes(urlFilter)) {
      setFilter(urlFilter as "all" | "pending" | "active" | "changes");
    }
  }, [urlFilter]);
  const [loading, setLoading] = useState<string | null>(null);
  const [expandedHotelId, setExpandedHotelId] = useState<string | null>(null);

  // Rejection / Changes Dialog State
  const [notesTargetHotel, setNotesTargetHotel] = useState<any | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [actionType, setActionType] = useState<"CHANGES_REQUESTED" | "REJECT">("CHANGES_REQUESTED");

  async function approveHotel(hotelId: string) {
    setLoading(hotelId);
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/approve`, { method: "POST" });
      if (res.ok) {
        setHotels((prev) =>
          prev.map((h) =>
            h.id === hotelId
              ? {
                  ...h,
                  is_active: true,
                  approved_at: new Date().toISOString(),
                  verification_status: "APPROVED",
                  admin_notes: null,
                }
              : h
          )
        );
        toast.success("Listing verified and approved! It is now live for guest bookings.");
      } else {
        toast.error("Failed to approve property.");
      }
    } catch {
      toast.error("Network error while approving.");
    } finally {
      setLoading(null);
    }
  }

  async function submitActionWithNotes() {
    if (!notesTargetHotel) return;
    setLoading(notesTargetHotel.id);

    try {
      const res = await fetch(`/api/admin/hotels/${notesTargetHotel.id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: actionType,
          notes: revisionNote,
        }),
      });

      if (res.ok) {
        setHotels((prev) =>
          prev.map((h) =>
            h.id === notesTargetHotel.id
              ? {
                  ...h,
                  is_active: false,
                  verification_status: actionType,
                  admin_notes: revisionNote,
                }
              : h
          )
        );
        toast.success(
          actionType === "CHANGES_REQUESTED"
            ? "Requested changes sent to host."
            : "Property rejected."
        );
        setNotesTargetHotel(null);
        setRevisionNote("");
      } else {
        toast.error("Failed to update status.");
      }
    } catch {
      toast.error("Network error.");
    } finally {
      setLoading(null);
    }
  }

  async function suspendHotel(hotelId: string) {
    setLoading(hotelId);
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/approve`, { method: "DELETE" });
      if (res.ok) {
        setHotels((prev) =>
          prev.map((h) =>
            h.id === hotelId ? { ...h, is_active: false, verification_status: "SUSPENDED" } : h
          )
        );
        toast.success("Property suspended from guest search.");
      } else {
        toast.error("Failed to suspend property.");
      }
    } catch {
      toast.error("Network error.");
    } finally {
      setLoading(null);
    }
  }

  const pendingCount = hotels.filter((h) => !h.approved_at || h.verification_status === "PENDING_VERIFICATION").length;

  const filtered = hotels.filter((h) => {
    const matchSearch =
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.city.toLowerCase().includes(search.toLowerCase()) ||
      h.state.toLowerCase().includes(search.toLowerCase());

    const isPending = !h.approved_at || h.verification_status === "PENDING_VERIFICATION";
    const isActive = h.is_active && h.verification_status === "APPROVED";
    const isChanges = h.verification_status === "CHANGES_REQUESTED" || h.verification_status === "REJECTED";

    if (filter === "pending") return matchSearch && isPending;
    if (filter === "active") return matchSearch && isActive;
    if (filter === "changes") return matchSearch && isChanges;
    return matchSearch;
  });

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-5xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-fs-ink">
              Property Moderation &amp; Approvals
            </h1>
            {pendingCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold whitespace-nowrap flex-shrink-0">
                {pendingCount} Pending
              </span>
            )}
          </div>
          <p className="text-xs text-fs-muted font-medium mt-1">
            Verify owner identity, safety documents, and inventory for dorms, flats, and hotels.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {[
            { id: "all", label: "All Spaces" },
            { id: "pending", label: `Pending Review (${pendingCount})` },
            { id: "active", label: "Active Live" },
            { id: "changes", label: "Revisions / Rejected" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
                filter === f.id
                  ? "bg-fs-ink text-white font-bold border-fs-ink shadow-sm"
                  : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Search Input */}
      <motion.div variants={fadeUp} className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
        <input
          className="w-full bg-white border border-fs-border rounded-2xl pl-10 pr-4 py-2.5 text-xs text-fs-ink placeholder-fs-muted shadow-sm focus:outline-none focus:border-fs-ink transition-colors"
          placeholder="Search by property name, city (e.g. Ranchi), or address…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </motion.div>

      {/* Hotel Cards List */}
      <motion.div variants={fadeUp} className="space-y-3.5">
        {filtered.map((h) => {
          const isPending = !h.approved_at || h.verification_status === "PENDING_VERIFICATION";
          const isExpanded = expandedHotelId === h.id;
          const roomType = h.room_types?.[0];

          return (
            <div key={h.id} className="bg-white border border-neutral-200/80 rounded-2xl p-4 sm:p-5 shadow-sm hover:border-black/30 transition-all overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                
                {/* Left: Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
                    {/* Category Tag */}
                    {h.category === "dormitory" ? (
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold flex items-center gap-1">
                        <Bed size={12} /> Dormitory (Bed Stays)
                      </span>
                    ) : h.category === "serviced_apartment" ? (
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center gap-1">
                        <Home size={12} /> Flat / Apartment (Airbnb Style)
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 text-[11px] font-bold flex items-center gap-1">
                        <Hotel size={12} /> Hotel / Lodge
                      </span>
                    )}

                    {/* Status Badge */}
                    <Badge
                      variant={
                        h.is_active
                          ? "available"
                          : h.verification_status === "CHANGES_REQUESTED"
                          ? "maintenance"
                          : isPending
                          ? "pending"
                          : "occupied"
                      }
                      label={
                        h.is_active
                          ? "Live & Approved"
                          : h.verification_status === "CHANGES_REQUESTED"
                          ? "Revisions Requested"
                          : isPending
                          ? "Pending Approval"
                          : "Suspended"
                      }
                    />

                    {h.gender_policy && h.gender_policy !== "MIXED" && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-700 font-mono font-bold">
                        {h.gender_policy}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-extrabold text-fs-ink truncate">{h.name}</h3>

                  <p className="text-xs text-neutral-500 font-medium flex items-center gap-1 mt-0.5">
                    <MapPin size={12} className="text-neutral-400" />
                    <span>{h.address || `${h.city}, ${h.state}`}</span>
                  </p>

                  {/* Host & Inventory Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 mt-3 pt-3 border-t border-neutral-100 text-xs text-neutral-600 font-medium">
                    <div>
                      Host: <span className="text-black font-bold">{h.organizations?.profiles?.full_name ?? "—"}</span>
                      {" · "}<span className="text-neutral-500">{h.organizations?.profiles?.phone ?? ""}</span>
                    </div>

                    <div>
                      Inventory:{" "}
                      <span className="text-black font-bold">
                        {roomType ? (
                          <>
                            {roomType.total_units ?? 1}{" "}
                            {roomType.unit_type === "BED"
                              ? (roomType.total_units ?? 1) === 1 ? "Bed" : "Beds"
                              : roomType.unit_type === "ENTIRE_FLAT"
                              ? "Entire Flat"
                              : (roomType.total_units ?? 1) === 1 ? "Room" : "Rooms"}
                            {roomType.bathrooms_count
                              ? ` · ${roomType.bathrooms_count} ${roomType.bathrooms_count === 1 ? "Bathroom" : "Bathrooms"}`
                              : ""}
                            {" · "}Rate: {formatINR(roomType.base_hourly_rate)}/hr
                          </>
                        ) : (
                          "Standard Inventory"
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Documents & Admin Notes */}
                  {h.verification_documents && h.verification_documents.length > 0 && (
                    <div className="mt-2.5 text-xs flex items-center gap-1.5 text-indigo-700 font-medium">
                      <FileText size={13} />
                      <span>Document: <strong>{h.verification_documents.join(", ")}</strong></span>
                    </div>
                  )}

                  {h.admin_notes && (
                    <div className="mt-2.5 text-xs p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-1.5">
                      <AlertTriangle size={13} className="mt-0.5 flex-shrink-0 text-amber-700" />
                      <span>Admin Note to Host: {h.admin_notes}</span>
                    </div>
                  )}
                </div>

                {/* Right: Actions */}
                <div className="w-full md:w-auto flex-shrink-0 flex flex-col gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-neutral-100">
                  <div className="flex flex-wrap md:flex-col gap-2">
                    {!h.is_active ? (
                      <Button
                        size="sm"
                        loading={loading === h.id}
                        onClick={() => approveHotel(h.id)}
                        className="flex-1 md:flex-initial bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-bold text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        <CheckCircle size={14} /> Approve &amp; Go Live
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={loading === h.id}
                        onClick={() => suspendHotel(h.id)}
                        className="flex-1 md:flex-initial text-neutral-700 border-neutral-200 hover:bg-neutral-100 text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        <XCircle size={14} /> Suspend Listing
                      </Button>
                    )}

                    {!h.is_active && isPending && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setNotesTargetHotel(h);
                          setActionType("CHANGES_REQUESTED");
                          setRevisionNote("Please provide a clearer photo of the entrance and corridor, plus electricity bill.");
                        }}
                        className="flex-1 md:flex-initial text-amber-800 border-amber-200 hover:bg-amber-50 text-xs px-3.5 py-2 whitespace-nowrap"
                      >
                        <MessageSquare size={13} /> Request Fix
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-2 pt-0.5">
                    <Link
                      href={`/admin/hotels/${h.id}`}
                      className="px-2.5 py-1.5 text-xs font-bold text-neutral-700 hover:text-black flex items-center gap-1 hover:bg-neutral-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Audit <ArrowUpRight size={12} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setExpandedHotelId(isExpanded ? null : h.id)}
                      className="px-2.5 py-1.5 text-xs text-neutral-500 hover:text-black flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isExpanded ? <>Less <ChevronUp size={12} /></> : <>Details <ChevronDown size={12} /></>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Expandable Details Drawer */}
              {isExpanded && (
                <div className="mt-3.5 pt-3.5 border-t border-neutral-100 text-xs space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-neutral-600">
                    <div>
                      <span className="text-neutral-400 block font-medium">Organization:</span>
                      <strong className="text-black">{h.organizations?.name || "—"}</strong> {h.organizations?.gstin ? `(GST: ${h.organizations.gstin})` : ""}
                    </div>
                    <div>
                      <span className="text-neutral-400 block font-medium">Submitted:</span>
                      <strong className="text-black">{formatLocalDate(h.created_at)}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-400 block font-medium">Verification Status:</span>
                      <strong className="text-black">{h.verification_status || "PENDING"}</strong>
                    </div>
                  </div>

                  {h.amenities && h.amenities.length > 0 && (
                    <div className="pt-1.5">
                      <span className="text-neutral-400 block mb-1 font-medium">Declared Amenities:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {h.amenities.map((a: string) => (
                          <span key={a} className="px-2 py-0.5 rounded-lg bg-neutral-100 border border-neutral-200 text-[11px] text-neutral-800 font-medium">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="bg-white border border-neutral-200/80 rounded-2xl text-center py-12 text-xs text-neutral-500">
            No properties match this filter.
          </div>
        )}
      </motion.div>

      {/* Request Changes / Rejection Modal */}
      {notesTargetHotel && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-fs-border rounded-3xl p-5 sm:p-7 max-w-lg w-full max-h-[90dvh] overflow-y-auto text-fs-ink shadow-2xl space-y-4">
            <div>
              <h3 className="text-lg font-black mb-1 text-fs-ink">
                {actionType === "CHANGES_REQUESTED" ? "Request Changes from Host" : "Reject Property"}
              </h3>
              <p className="text-xs text-neutral-500 font-medium">
                Property: <strong>{notesTargetHotel.name}</strong> ({notesTargetHotel.city})
              </p>
            </div>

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
                Request Revisions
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
                Feedback note to Host (visible on their partner dashboard):
              </label>
              <textarea
                rows={3}
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-fs-surface border border-fs-border text-xs text-fs-ink resize-none focus:outline-none focus:border-fs-ink transition-colors"
                placeholder="e.g. Please upload clear photo of shared washrooms and valid electricity consumer number."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setNotesTargetHotel(null)}
                className="border-neutral-200 text-neutral-700 hover:bg-neutral-100 text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                loading={loading === notesTargetHotel.id}
                onClick={submitActionWithNotes}
                className={
                  actionType === "CHANGES_REQUESTED"
                    ? "bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs"
                    : "bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
                }
              >
                Send Decision →
              </Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
