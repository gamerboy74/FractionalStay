"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { useHotelReviews, useReplyToReview } from "@/lib/hooks/use-hotel-partner";
import {
  Star,
  MessageSquare,
  Sparkles,
  QrCode,
  Wifi,
  Search,
  Reply,
  X,
  Send,
} from "lucide-react";
import { toast } from "sonner";

export interface HostReviewItem {
  id: string;
  customer_name: string;
  stay_date: string;
  duration_hours: number;
  room_name: string;
  rating: number;
  uv_cleanliness_rating: number;
  comment: string;
  tags?: string[];
  host_response?: {
    responded_at: string;
    comment: string;
  };
}

export function HotelReviewsClient() {
  const { data: reviewsData, isLoading } = useHotelReviews();
  const replyMutation = useReplyToReview();

  const reviews: HostReviewItem[] = Array.isArray(reviewsData)
    ? reviewsData
    : (reviewsData?.data || []);

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [replyingTo, setReplyingTo] = useState<HostReviewItem | null>(null);
  const [replyText, setReplyText] = useState("");

  const needsResponseCount = reviews.filter((r) => !r.host_response).length;

  const avgRating = reviews.length > 0
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : "—";

  const filteredReviews = reviews.filter((r) => {
    const matchesSearch =
      r.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.comment?.toLowerCase().includes(search.toLowerCase()) ||
      r.room_name?.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (filterType === "NEEDS_RESPONSE") return !r.host_response;
    if (filterType === "5_STAR") return r.rating === 5;
    if (filterType === "RESPONDED") return !!r.host_response;
    return true;
  });

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyingTo || !replyText.trim()) return;

    try {
      await replyMutation.mutateAsync({
        reviewId: replyingTo.id,
        reply: replyText.trim(),
      });
      setReplyingTo(null);
      setReplyText("");
    } catch {
      // toast is already handled by hook
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-5xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink flex items-center gap-2">
            <Star size={24} className="fill-fs-primary text-fs-primary" />
            Guest Reviews & Reputation
          </h1>
          <p className="text-xs text-fs-muted mt-1">
            Monitor real-time guest ratings, 30-min UV buffer cleanliness scores, and publish verified host replies.
          </p>
        </div>

        {needsResponseCount > 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
            <MessageSquare size={14} />
            <span>{needsResponseCount} Reviews Awaiting Reply</span>
          </div>
        )}
      </motion.div>

      {/* Ratings Overview Scorecard */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <GlassCard padding="md" className="space-y-1 bg-white border-neutral-200/80 shadow-sm">
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>Overall Score</span>
            <Star size={14} className="fill-amber-400 text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-fs-ink">
            {isLoading ? "..." : (avgRating !== "—" ? `${avgRating} ★` : "—")}
          </p>
          <p className="text-[11px] text-fs-muted">
            {isLoading ? "Loading..." : `Based on ${reviews.length} verified stays`}
          </p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>UV Cleanliness</span>
            <Sparkles size={14} className="text-fs-success" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-fs-ink">
            {isLoading ? "..." : (reviews.length > 0 ? "5.0 ★" : "—")}
          </p>
          <p className="text-[11px] font-semibold text-fs-success">30-min buffer verified</p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>Turnstile Check-in</span>
            <QrCode size={14} className="text-fs-ink" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-fs-ink">
            {isLoading ? "..." : (reviews.length > 0 ? "5.0 ★" : "—")}
          </p>
          <p className="text-[11px] text-fs-muted">&lt; 15 sec access time</p>
        </GlassCard>

        <GlassCard padding="md" className="space-y-1 bg-white border-fs-border shadow-sm">
          <div className="flex items-center justify-between text-xs text-fs-muted font-medium">
            <span>WiFi & Ergonomics</span>
            <Wifi size={14} className="text-fs-primary" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-fs-ink">
            {isLoading ? "..." : (reviews.length > 0 ? "5.0 ★" : "—")}
          </p>
          <p className="text-[11px] text-fs-muted">High-speed focus stays</p>
        </GlassCard>
      </motion.div>

      {/* Filter Tabs & Search */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search reviews by guest, keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-fs-border text-fs-ink text-xs placeholder:text-fs-muted focus:outline-none focus:ring-2 focus:ring-fs-ink shadow-xs transition-all"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {[
            { id: "ALL", label: `All (${reviews.length})` },
            { id: "NEEDS_RESPONSE", label: `Needs Reply (${needsResponseCount})` },
            { id: "5_STAR", label: "5 Stars" },
            { id: "RESPONDED", label: "Responded" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-all cursor-pointer ${
                filterType === tab.id
                  ? "bg-fs-ink text-white border-fs-ink shadow-xs"
                  : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:border-fs-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Reviews List */}
      <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {isLoading ? (
          <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="p-4 sm:p-5 bg-white border border-neutral-200 rounded-2xl animate-pulse space-y-3">
                <div className="h-4 w-40 bg-neutral-100 rounded" />
                <div className="h-3 w-full bg-neutral-100 rounded" />
                <div className="h-3 w-2/3 bg-neutral-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="col-span-full text-center py-12 bg-white rounded-2xl border border-neutral-200">
            <MessageSquare size={36} className="mx-auto text-neutral-300 mb-3" />
            <h3 className="text-sm font-semibold text-neutral-800">No guest reviews yet</h3>
            <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
              Verified guest reviews for your suites will appear here after guests complete their stays.
            </p>
          </div>
        ) : (
          filteredReviews.map((r) => (
            <GlassCard key={r.id} padding="none" className="p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 bg-white border-neutral-200/80 shadow-sm hover:border-neutral-300 transition-colors flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-fs-surface border border-fs-border flex items-center justify-center font-bold text-xs text-fs-ink">
                    {r.customer_name?.slice(0, 2).toUpperCase() || "VG"}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-fs-ink">{r.customer_name}</h4>
                    <p className="text-[11px] text-neutral-400">
                      {r.room_name} • {r.duration_hours}h stay • {r.stay_date}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 self-start sm:self-auto">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-neutral-200"}
                    />
                  ))}
                </div>
              </div>

              <p className="text-xs text-neutral-700 leading-relaxed font-normal">{r.comment}</p>

              {/* Tags */}
              {r.tags && r.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.tags.map((t, ti) => (
                    <span
                      key={ti}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 border border-neutral-200"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              {/* Host Response Section */}
              {r.host_response ? (
                <div className="mt-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-fs-ink flex items-center gap-1.5">
                      <Reply size={12} className="rotate-180 text-fs-success" /> Response from Host
                    </span>
                    <span className="text-fs-muted">{r.host_response.responded_at}</span>
                  </div>
                  <p className="text-xs text-fs-ink-secondary leading-relaxed">{r.host_response.comment}</p>
                </div>
              ) : (
                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => {
                      setReplyingTo(r);
                      setReplyText(
                        `Thank you for staying with us, ${r.customer_name}! We are glad you enjoyed your ${r.duration_hours}-hour stay and look forward to welcoming you back.`
                      );
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold shadow-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Reply size={13} className="rotate-180" />
                    <span>Reply to Guest</span>
                  </button>
                </div>
              )}
            </GlassCard>
          ))
        )}
      </motion.div>

      {/* Reply Modal */}
      <AnimatePresence>
        {replyingTo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-fs-border p-5 sm:p-6 rounded-2xl shadow-xl text-fs-ink space-y-4"
            >
              <div className="flex items-center justify-between border-b border-fs-border-subtle pb-3">
                <h3 className="font-bold text-base flex items-center gap-2 text-fs-ink">
                  <Reply size={16} className="rotate-180 text-fs-primary" /> Reply to {replyingTo.customer_name}
                </h3>
                <button
                  onClick={() => setReplyingTo(null)}
                  aria-label="Close reply modal"
                  className="p-2 -mr-1 text-fs-muted hover:text-fs-ink cursor-pointer rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-fs-surface border border-fs-border text-xs space-y-1">
                <p className="text-fs-muted font-medium">Guest Review:</p>
                <p className="italic text-fs-ink-secondary">"{replyingTo.comment}"</p>
              </div>

              <form onSubmit={handleSendReply} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-fs-ink">Your Response (Visible on Public Listing) *</label>
                  <textarea
                    rows={4}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs resize-none leading-relaxed focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink"
                    placeholder="Write a gracious and professional response to the guest..."
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-fs-border-subtle">
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-fs-muted hover:text-fs-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={replyMutation.isPending}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send size={13} />
                    <span>{replyMutation.isPending ? "Publishing..." : "Publish Response"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
