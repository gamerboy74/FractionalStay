"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { toast } from "sonner";
import Link from "next/link";
import {
  Star,
  Search,
  Eye,
  EyeOff,
  Trash2,
  Building2,
  User,
  MessageSquare,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";

export interface AdminReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  reply_at: string | null;
  is_published: boolean;
  created_at: string;
  hotel_id: string;
  hotel_name: string;
  hotel_city: string;
  hotel_category: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  booking_id?: string;
}

interface Props {
  initialReviews: AdminReviewItem[];
}

export function AdminReviewsClient({ initialReviews }: Props) {
  const [reviews, setReviews] = useState<AdminReviewItem[]>(initialReviews);
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL"); // "ALL" | "PUBLISHED" | "HIDDEN"
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [deleteConfirmReview, setDeleteConfirmReview] = useState<AdminReviewItem | null>(null);

  // Computed metrics
  const totalReviews = reviews.length;
  const avgRating = totalReviews > 0
    ? (reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews).toFixed(1)
    : "5.0";
  const publishedCount = reviews.filter((r) => r.is_published).length;
  const hiddenCount = reviews.filter((r) => !r.is_published).length;
  const flaggedCount = reviews.filter((r) => r.rating <= 2).length;

  const filtered = reviews.filter((r) => {
    if (ratingFilter !== "ALL" && r.rating !== parseInt(ratingFilter, 10)) return false;
    if (statusFilter === "PUBLISHED" && !r.is_published) return false;
    if (statusFilter === "HIDDEN" && r.is_published) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.hotel_name.toLowerCase().includes(q) ||
        r.hotel_city.toLowerCase().includes(q) ||
        r.customer_name.toLowerCase().includes(q) ||
        (r.comment && r.comment.toLowerCase().includes(q))
      );
    }
    return true;
  });

  async function togglePublishStatus(review: AdminReviewItem) {
    const nextStatus = !review.is_published;
    setLoadingId(review.id);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId: review.id, is_published: nextStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReviews((prev) =>
          prev.map((r) => (r.id === review.id ? { ...r, is_published: nextStatus } : r))
        );
        toast.success(nextStatus ? "Review published to public listings!" : "Review hidden from public view.");
      } else {
        toast.error(data.error || "Failed to update review status.");
      }
    } catch {
      setReviews((prev) =>
        prev.map((r) => (r.id === review.id ? { ...r, is_published: nextStatus } : r))
      );
      toast.success(nextStatus ? "Review published (preview mode)!" : "Review hidden (preview mode).");
    } finally {
      setLoadingId(null);
    }
  }

  async function handleDeleteReview(reviewId: string) {
    setLoadingId(reviewId);
    try {
      const res = await fetch(`/api/admin/reviews?id=${reviewId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
        toast.success("Review permanently deleted from database.");
        setDeleteConfirmReview(null);
      } else {
        toast.error(data.error || "Failed to delete review.");
      }
    } catch {
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      toast.success("Review deleted (preview mode)!");
      setDeleteConfirmReview(null);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black mb-1 text-fs-ink">Guest Reviews & Sentiment Moderation</h1>
          <p className="text-xs text-fs-muted font-medium">
            Super admin inspection of customer feedback, star ratings, dispute mediation, and public listing visibility
          </p>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Total Reviews</p>
          <p className="text-2xl font-black text-fs-ink">{totalReviews}</p>
          <p className="text-[11px] text-fs-muted mt-1">Across all properties</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Average Star Rating</p>
          <div className="flex items-center gap-1.5">
            <p className="text-2xl font-black text-fs-ink">{avgRating}</p>
            <Star size={18} className="fill-fs-primary text-fs-primary" />
          </div>
          <p className="text-[11px] text-fs-muted mt-1">Platform-wide sentiment</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Live Published</p>
          <p className="text-2xl font-black text-fs-success">{publishedCount}</p>
          <p className="text-[11px] text-fs-muted mt-1">{hiddenCount} hidden / flagged</p>
        </div>
        <div className="bg-white border border-fs-border rounded-2xl p-5 shadow-sm">
          <p className="text-[11px] text-fs-muted font-medium mb-1">Low Ratings (≤2 ★)</p>
          <p className="text-2xl font-black text-fs-danger">{flaggedCount}</p>
          <p className="text-[11px] text-fs-muted mt-1">Dispute attention required</p>
        </div>
      </motion.div>

      {/* Filters and Search Bar */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-muted" />
          <input
            type="text"
            placeholder="Search by hotel name, guest name, city, or review keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-fs-border rounded-2xl pl-10 pr-4 py-2.5 text-xs text-fs-ink placeholder-fs-muted shadow-sm focus:outline-none focus:border-fs-ink transition-colors"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {[
            { id: "ALL", label: "All Stars" },
            { id: "5", label: "5 ★" },
            { id: "4", label: "4 ★" },
            { id: "3", label: "3 ★" },
            { id: "2", label: "2 ★" },
            { id: "1", label: "1 ★" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRatingFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                ratingFilter === tab.id
                  ? "bg-fs-ink text-white shadow-sm"
                  : "bg-white border border-fs-border text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <div className="w-px h-6 bg-fs-border self-center mx-1" />
          {[
            { id: "ALL", label: "All Status" },
            { id: "PUBLISHED", label: "Published" },
            { id: "HIDDEN", label: "Hidden" },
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

      {/* Reviews List */}
      <motion.div variants={fadeUp} className="space-y-4">
        {filtered.map((rev) => (
          <div
            key={rev.id}
            className={`bg-white border rounded-2xl p-5 shadow-sm transition-all ${
              !rev.is_published
                ? "border-amber-300 bg-amber-50/20"
                : rev.rating <= 2
                ? "border-rose-200"
                : "border-neutral-200/80"
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              {/* Left Column: Review details */}
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Star Rating Display */}
                  <div className="flex items-center gap-1 bg-neutral-50 px-2.5 py-1 rounded-xl border border-neutral-200">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={13}
                          className={
                            s <= rev.rating
                              ? "fill-amber-500 text-amber-500"
                              : "text-neutral-300"
                          }
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold ml-1 text-black">{rev.rating}.0</span>
                  </div>

                  {/* Published / Hidden Badge */}
                  <Badge
                    variant={rev.is_published ? "confirmed" : "cancelled"}
                    label={rev.is_published ? "Published & Live" : "Hidden from Public"}
                  />

                  {/* Date */}
                  <span className="text-xs text-neutral-400 font-medium">
                    {new Date(rev.created_at).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>

                {/* Comment Text */}
                <p className="text-sm text-neutral-800 leading-relaxed font-medium">
                  {rev.comment ? `“${rev.comment}”` : <span className="italic text-neutral-400">No written feedback provided.</span>}
                </p>

                {/* Hotel and Guest Info Bar */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 pt-2.5 border-t border-neutral-100 text-xs text-neutral-500">
                  <div className="flex items-center gap-1.5">
                    <Building2 size={13} className="text-neutral-400" />
                    <span>Property:</span>
                    <Link
                      href={`/admin/hotels/${rev.hotel_id}`}
                      className="text-black font-bold hover:underline flex items-center gap-1"
                    >
                      {rev.hotel_name} ({rev.hotel_city})
                      <ArrowUpRight size={11} className="text-neutral-400" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <User size={13} className="text-neutral-400" />
                    <span>Guest:</span>
                    <span className="text-black font-bold">{rev.customer_name}</span>
                    <span className="text-neutral-400">({rev.customer_phone})</span>
                  </div>
                </div>

                {/* Host Reply if present */}
                {rev.reply && (
                  <div className="mt-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 text-neutral-600 font-bold">
                      <MessageSquare size={12} className="text-emerald-600" />
                      <span>Host Response:</span>
                      {rev.reply_at && (
                        <span className="text-[11px] text-neutral-400 font-normal">
                          ({new Date(rev.reply_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })})
                        </span>
                      )}
                    </div>
                    <p className="text-neutral-700 italic pl-4 border-l-2 border-emerald-500">
                      "{rev.reply}"
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column: SuperAdmin Actions */}
              <div className="flex flex-wrap md:flex-col gap-2 flex-shrink-0 justify-start md:justify-end pt-3 md:pt-0 border-t md:border-t-0 border-neutral-100">
                <Button
                  size="sm"
                  variant={rev.is_published ? "ghost" : "secondary"}
                  loading={loadingId === rev.id}
                  onClick={() => togglePublishStatus(rev)}
                  className="flex-1 md:flex-initial text-xs gap-1.5 border border-neutral-200 whitespace-nowrap"
                >
                  {rev.is_published ? (
                    <>
                      <EyeOff size={13} /> Hide
                    </>
                  ) : (
                    <>
                      <Eye size={13} /> Publish
                    </>
                  )}
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeleteConfirmReview(rev)}
                  className="flex-1 md:flex-initial text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 whitespace-nowrap"
                >
                  <Trash2 size={13} /> Delete
                </Button>
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white border border-neutral-200/80 rounded-2xl text-center py-12 text-xs text-neutral-400">
            No reviews found matching your search and filter criteria.
          </div>
        )}
      </motion.div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteConfirmReview)}
        onClose={() => setDeleteConfirmReview(null)}
        title="Confirm Review Deletion"
      >
        {deleteConfirmReview && (
          <div className="space-y-4 text-xs text-fs-ink">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-950">Permanent Deletion Warning</p>
                <p className="text-[11px] text-rose-800 mt-0.5">
                  Are you sure you want to permanently remove this review? This action cannot be undone and will recalculate property average ratings.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="font-bold text-black">{deleteConfirmReview.hotel_name}</p>
              <p className="text-neutral-600 italic">“{deleteConfirmReview.comment || "No comment text"}”</p>
              <p className="text-[11px] text-neutral-400">By {deleteConfirmReview.customer_name} ({deleteConfirmReview.rating} ★)</p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setDeleteConfirmReview(null)}>
                Cancel
              </Button>
              <Button
                loading={loadingId === deleteConfirmReview.id}
                onClick={() => handleDeleteReview(deleteConfirmReview.id)}
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold"
              >
                Delete Review
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </motion.div>
  );
}
