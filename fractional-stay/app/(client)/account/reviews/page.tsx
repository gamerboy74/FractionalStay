"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useUserReviewsQuery, useSubmitReviewMutation } from "@/lib/queries";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  Star,
  Sparkles,
  CheckCircle2,
  Clock,
  Building2,
  MessageSquare,
  ArrowRight,
  X,
  Send,
  ThumbsUp,
  MapPin,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";

interface CompletedStayToReview {
  id: string;
  hotel_id: string;
  hotel_name: string;
  city: string;
  room_name: string;
  date: string;
  duration_hours: number;
  image: string;
}

interface SubmittedReview {
  id: string;
  hotel_name: string;
  stay_date: string;
  rating: number;
  uv_cleanliness_endorsed: boolean;
  comment: string;
  host_response?: string;
}

export default function AccountReviewsPage() {
  const [activeTab, setActiveTab] = useState<"pending" | "submitted">("pending");

  // Review Form Modal
  const [reviewingStay, setReviewingStay] = useState<CompletedStayToReview | null>(null);
  const [selectedRating, setSelectedRating] = useState(5);
  const [uvEndorsed, setUvEndorsed] = useState(true);
  const [reviewComment, setReviewComment] = useState("");

  // Backend query & mutation integrations
  const { data: userReviewsData, isLoading: isReviewsLoading } = useUserReviewsQuery();
  const submitReviewMutation = useSubmitReviewMutation();

  const submittedReviews: SubmittedReview[] = userReviewsData?.data ?? [];
  const pendingStays: CompletedStayToReview[] = userReviewsData?.pending ?? [];

  async function handlePostReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewingStay || !reviewComment.trim()) return;

    try {
      await submitReviewMutation.mutateAsync({
        hotel_id: reviewingStay.hotel_id,
        booking_id: reviewingStay.id,
        rating: selectedRating,
        comment: reviewComment.trim(),
        uv_cleanliness_endorsed: uvEndorsed,
      });

      setReviewingStay(null);
      setReviewComment("");
      setActiveTab("submitted");
    } catch {
      // Error toast is displayed by useSubmitReviewMutation
    }
  }

  return (
    <div className="min-h-dvh pt-4 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-fs-ink">
      <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6">
        {/* Header */}
        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-2">
              <Star size={13} className="fill-fs-primary text-fs-primary" />
              <span>Verified Traveler Reviews</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-fs-ink tracking-tight">
              My Reviews & Ratings
            </h1>
            <p className="text-xs text-fs-muted font-medium mt-0.5">
              Review completed hourly stays and endorse properties adhering to the 30-min UV buffer.
            </p>
          </div>

          <Link
            href="/account/bookings"
            className="text-xs font-bold text-fs-ink-secondary hover:text-fs-ink hover:underline self-start"
          >
            ← Back to My Trips
          </Link>
        </motion.div>

        {/* Tab Switcher */}
        <motion.div variants={fadeUp} className="flex items-center gap-2 border-b border-fs-border-subtle pb-3">
          <button
            onClick={() => setActiveTab("pending")}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeTab === "pending"
                ? "bg-fs-ink text-white shadow-sm"
                : "bg-white text-fs-muted hover:text-fs-ink border border-fs-border"
            }`}
          >
            Awaiting Review ({pendingStays.length})
          </button>
          <button
            onClick={() => setActiveTab("submitted")}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeTab === "submitted"
                ? "bg-fs-ink text-white shadow-sm"
                : "bg-white text-fs-muted hover:text-fs-ink border border-fs-border"
            }`}
          >
            Past Reviews ({submittedReviews.length})
          </button>
        </motion.div>

        {/* Tab Content: Awaiting Review */}
        {activeTab === "pending" && (
          <motion.div variants={fadeUp} className="space-y-4">
            {isReviewsLoading ? (
              <div className="bg-white border border-fs-border rounded-3xl p-8 text-center text-xs text-fs-muted">
                Loading pending stays...
              </div>
            ) : pendingStays.length === 0 ? (
              <div className="bg-white border border-fs-border rounded-3xl p-10 text-center space-y-3 shadow-sm">
                <p className="text-3xl">🎉</p>
                <h3 className="font-extrabold text-base text-fs-ink">All Caught Up!</h3>
                <p className="text-xs text-fs-muted max-w-sm mx-auto font-medium">
                  You have reviewed all your past hourly stays. Book your next micro-stay to leave more feedback!
                </p>
                <div className="pt-2">
                  <Link
                    href="/search"
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white text-xs font-bold shadow-md hover:from-fs-primary-hover hover:to-fs-primary-deep transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Find an Hourly Stay</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ) : (
              pendingStays.map((stay) => (
                <div
                  key={stay.id}
                  className="bg-white border border-fs-border rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 hover:border-fs-ink transition-all"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden relative flex-shrink-0 border border-fs-border">
                      {/* Image thumbnail */}
                      <img src={stay.image} alt={stay.hotel_name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-fs-success bg-emerald-50 px-2 py-0.5 rounded-md inline-block mb-1">
                        Completed {stay.duration_hours}h Stay
                      </span>
                      <h4 className="font-extrabold text-sm sm:text-base text-fs-ink">{stay.hotel_name}</h4>
                      <p className="text-xs text-fs-muted font-medium">
                        {stay.room_name} · {stay.city}
                      </p>
                      <p className="text-[11px] text-fs-subtle mt-0.5">{stay.date}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setReviewingStay(stay);
                      setSelectedRating(5);
                      setUvEndorsed(true);
                      setReviewComment("");
                    }}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold shadow-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-stretch sm:self-auto justify-center"
                  >
                    <Star size={14} className="fill-white" />
                    <span>Write Review</span>
                  </button>
                </div>
              ))
            )}
          </motion.div>
        )}

        {/* Tab Content: Submitted Reviews */}
        {activeTab === "submitted" && (
          <motion.div variants={fadeUp} className="space-y-4">
            {isReviewsLoading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="bg-white border border-fs-border rounded-3xl p-6 shadow-sm animate-pulse space-y-3">
                    <div className="h-4 bg-fs-border-subtle rounded w-1/4" />
                    <div className="h-3 bg-fs-surface rounded w-3/4" />
                  </div>
                ))}
              </div>
            ) : submittedReviews.length === 0 ? (
              <div className="bg-white border border-fs-border rounded-3xl p-10 text-center space-y-3 shadow-sm">
                <p className="text-3xl">📝</p>
                <h3 className="font-extrabold text-base text-fs-ink">No Reviews Published Yet</h3>
                <p className="text-xs text-fs-muted max-w-sm mx-auto font-medium">
                  Once you review your stays, your verified ratings and UV cleanliness endorsements will show up here.
                </p>
              </div>
            ) : (
              submittedReviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-fs-border rounded-3xl p-6 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-extrabold text-sm text-fs-ink">{r.hotel_name}</h4>
                      <p className="text-[11px] text-neutral-500 font-medium">{r.stay_date}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={14}
                          className={i < r.rating ? "fill-amber-500 text-amber-500" : "text-neutral-300"}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-neutral-700 leading-relaxed font-medium">{r.comment}</p>

                  {r.uv_cleanliness_endorsed && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
                      <Sparkles size={12} className="text-emerald-700" />
                      <span>Certified 30-min UV Cleanliness Endorsed</span>
                    </div>
                  )}

                  {r.host_response && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 text-xs space-y-1">
                      <span className="font-bold text-black flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-600" /> Host Response
                      </span>
                      <p className="text-neutral-600 leading-relaxed font-medium">{r.host_response}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </motion.div>
        )}
      </motion.div>

      {/* Review Submission Modal */}
      <AnimatePresence>
        {reviewingStay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-fs-border p-5 sm:p-6 rounded-3xl shadow-2xl text-fs-ink space-y-5"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div>
                  <h3 className="font-black text-base">Rate Your Stay</h3>
                  <p className="text-xs text-neutral-500 font-medium">{reviewingStay.hotel_name}</p>
                </div>
                <button onClick={() => setReviewingStay(null)} className="p-1 text-neutral-400 hover:text-black">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handlePostReview} className="space-y-4 text-xs">
                {/* Star Picker */}
                <div>
                  <label className="font-bold block mb-1.5 text-neutral-800">Overall Rating *</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setSelectedRating(star)}
                        className="p-1 text-2xl transition-transform hover:scale-110 cursor-pointer"
                      >
                        <Star
                          size={28}
                          className={
                            star <= selectedRating
                              ? "fill-amber-500 text-amber-500"
                              : "text-neutral-300 hover:text-neutral-400"
                          }
                        />
                      </button>
                    ))}
                    <span className="text-xs font-bold text-neutral-600 ml-2">
                      {selectedRating === 5 ? "Exceptional" : selectedRating === 4 ? "Very Good" : "Good"}
                    </span>
                  </div>
                </div>

                {/* UV Cleanliness Toggle */}
                <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={uvEndorsed}
                      onChange={(e) => setUvEndorsed(e.target.checked)}
                      className="rounded accent-black w-4 h-4"
                    />
                    <div>
                      <span className="font-bold text-black block">
                        Endorse 30-Minute UV Cleanliness Buffer
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Room was spotless, fresh linens, zero odor, and sanitized prior to check-in.
                      </span>
                    </div>
                  </label>
                </div>

                {/* Review Text */}
                <div>
                  <label className="font-bold block mb-1 text-neutral-800">Your Experience Feedback *</label>
                  <textarea
                    rows={4}
                    required
                    placeholder="How was the speed-gate turnstile entry, WiFi speed, noise isolation, and comfort?..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="w-full text-xs py-2.5 px-3 border border-fs-border rounded-xl bg-white text-fs-ink outline-none focus:border-fs-ink transition-all font-medium resize-none leading-relaxed"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-fs-border-subtle">
                  <button
                    type="button"
                    onClick={() => setReviewingStay(null)}
                    className="px-4 py-2 rounded-full text-xs font-semibold text-fs-muted hover:text-fs-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full text-xs font-bold bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={13} />
                    <span>Submit Review</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
