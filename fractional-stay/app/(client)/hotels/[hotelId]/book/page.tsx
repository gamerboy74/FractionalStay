"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { format } from "date-fns";
import { useBookingStore } from "@/stores/booking-store";
import { GlassCard } from "@/components/ui/glass-card";
import {
  formatINR,
  formatLocalDate,
  formatLocalTime,
  buildCheckInAt,
  buildCheckOutAt,
  cn,
} from "@/lib/utils";
import { calculatePrice, evaluatePromoCode } from "@/lib/pricing";
import {
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Lock,
  Star,
  Smartphone,
  Building,
  Check,
  AlertCircle,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useHotelDetailQuery, useCreateBookingMutation } from "@/lib/queries";
import type { Addon } from "@/types";

export default function BookPage({ params }: { params: Promise<{ hotelId: string }> }) {
  const resolvedParams = use(params);
  const hotelId = resolvedParams.hotelId;

  const router = useRouter();
  const store = useBookingStore();
  const createBookingMutation = useCreateBookingMutation();

  const [isMounted, setIsMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "hotel">("upi");
  const [editingTrip, setEditingTrip] = useState(false);
  const [promoInput, setPromoInput] = useState(store.discount_code || "");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(store.discount_code || null);

  const { data: hotelResponse, isLoading: isHotelLoading, isError: isHotelError } = useHotelDetailQuery(hotelId);
  const hotelDetail = hotelResponse?.data;

  useEffect(() => {
    setIsMounted(true);
    createClient()
      .auth.getUser()
      .then(({ data }) => setAuthenticated(!!data.user));
  }, []);

  // Always re-sync hotelContext when navigating to a different hotelId
  useEffect(() => {
    if (hotelDetail && store.hotelContext?.hotel_id !== hotelDetail.id) {
      const rt = hotelDetail.room_types?.[0];
      if (rt) {
        store.setHotelContext({
          hotel_id: hotelDetail.id,
          hotel_name: hotelDetail.name,
          room_type_id: rt.id,
          room_type_name: rt.name,
          room_image: rt.images?.[0] ?? hotelDetail.images?.[0] ?? "",
          base_hourly_rate: rt.base_hourly_rate,
          min_hours: rt.min_hours,
          max_hours: rt.max_hours,
        });
      }
    }
  }, [hotelDetail, store]);

  if (isHotelError || (!isHotelLoading && !hotelDetail)) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center text-center p-4">
        <AlertCircle className="w-12 h-12 text-fs-danger mb-4" />
        <h2 className="font-display text-2xl text-fs-ink mb-2">Hotel Not Available</h2>
        <p className="text-sm text-fs-muted mb-6 max-w-md">
          We could not load real reservation details for this hotel. It may be inactive or currently unavailable.
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="px-5 py-2.5 bg-fs-ink text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-fs-ink-hover transition-colors"
        >
          Return to Explore
        </button>
      </div>
    );
  }

  if (!isMounted || isHotelLoading || !store.hotelContext || store.hotelContext.hotel_id !== hotelId) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-fs-muted text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full border-2 border-fs-ink border-t-transparent animate-spin" />
          <span>Configuring hourly reservation from live inventory...</span>
        </div>
      </div>
    );
  }

  const hotelContext = store.hotelContext;
  if (!hotelContext || !hotelDetail) return null;

  const {
    date,
    check_in_time,
    duration_hours,
    guests_count,
    selected_addons,
    toggleAddon,
  } = store;

  const matchedRoomType = hotelDetail.room_types?.find((rt) => rt.id === hotelContext.room_type_id)
    ?? hotelDetail.room_types?.[0];
  const maxGuests = matchedRoomType?.capacity ?? 4;
  const minHours = hotelContext.min_hours || 1;
  const maxHours = hotelContext.max_hours || 12;
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const checkInIso = buildCheckInAt(date, check_in_time);
  const checkOutIso = buildCheckOutAt(checkInIso, duration_hours);

  const addonTotal = selected_addons.reduce((sum, a) => sum + a.addon.price * a.quantity, 0);
  const gross = parseFloat(((hotelContext.base_hourly_rate ?? 700) * duration_hours).toFixed(2)) + addonTotal;
  const promoEval = evaluatePromoCode(appliedPromo, gross, duration_hours);
  const price = calculatePrice({
    base_hourly_rate: hotelContext.base_hourly_rate ?? 700,
    duration_hours,
    addon_total: addonTotal,
    flat_discount_amount: promoEval.valid ? promoEval.discountAmount : 0,
  });

  function toggleAddonItem(addon: Addon) {
    toggleAddon(addon);
  }

  function handleApplyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      store.setDiscountCode("");
      return;
    }
    const res = evaluatePromoCode(code, gross, duration_hours);
    if (!res.valid) {
      toast.error(res.error || "Invalid promo code.");
      return;
    }
    setAppliedPromo(code);
    store.setDiscountCode(code);
    toast.success(`Promo ${code} applied (${res.label})!`);
  }

  async function handleConfirmBook() {
    if (authenticated === false) {
      toast.error("Please sign in to confirm your stay.");
      router.push(`/login?from=${encodeURIComponent(`/hotels/${hotelId}/book`)}`);
      return;
    }

    setLoading(true);
    try {
      await createBookingMutation.mutateAsync({
        hotel_id: hotelContext.hotel_id,
        room_type_id: hotelContext.room_type_id,
        check_in_at: checkInIso,
        check_out_at: checkOutIso,
        duration_hours,
        guests_count: Math.min(guests_count, maxGuests),
        payment_method: paymentMethod,
        addon_ids: selected_addons.map((a) => a.addon.id),
        promo_code: promoEval.valid ? promoEval.code : null,
      });

      toast.success("Reservation confirmed! Your digital key pass is active.");
      store.reset();
      router.push("/account/bookings");
    } catch (err: any) {
      toast.error(err.message || "Failed to confirm reservation. Please check room availability and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh pt-8 pb-20 max-w-6xl mx-auto px-4 sm:px-6 text-fs-ink">
      <div className="mb-6">
        <button
          type="button"
          onClick={() => router.back()}
          className="gap-2 text-xs font-bold inline-flex items-center text-fs-muted hover:text-fs-ink transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} /> Back to hotel
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* ─── LEFT COLUMN (7 COLS): TRIP & PAYMENT ─── */}
        <div className="lg:col-span-7 space-y-8">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl text-fs-ink tracking-tight leading-none mb-2">
              Confirm and pay
            </h1>
            <p className="text-xs text-fs-muted font-medium">
              Review your hourly stay details and instant access terms.
            </p>
          </div>

          {/* 1. Your Trip Details */}
          <GlassCard padding="md" className="space-y-4 border-fs-border bg-white shadow-sm rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-fs-ink">Your Trip</h2>
              <button
                type="button"
                onClick={() => setEditingTrip(!editingTrip)}
                className="text-xs font-bold text-fs-ink hover:text-fs-primary hover:underline cursor-pointer"
              >
                {editingTrip ? "Done" : "Edit"}
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-fs-border-subtle">
                <div>
                  <p className="text-xs font-bold text-fs-ink">Stay Date</p>
                  <p className="text-xs text-fs-muted font-medium">{formatLocalDate(checkInIso)}</p>
                </div>
                {editingTrip && (
                  <input
                    type="date"
                    min={todayStr}
                    value={date}
                    onChange={(e) => store.setDate(e.target.value)}
                    className="w-full sm:w-auto bg-white border border-fs-border rounded-lg text-xs py-1.5 px-2 text-fs-ink focus:outline-none focus:border-fs-ink"
                  />
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-fs-border-subtle">
                <div>
                  <p className="text-xs font-bold text-fs-ink">Time &amp; Duration</p>
                  <p className="text-xs text-fs-muted font-mono tabular-nums font-medium">
                    {formatLocalTime(checkInIso)} to {formatLocalTime(checkOutIso)} ({duration_hours} hours)
                  </p>
                </div>
                {editingTrip && (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={check_in_time}
                      onChange={(e) => store.setCheckInTime(e.target.value)}
                      className="flex-1 sm:flex-initial bg-white border border-fs-border rounded-lg text-xs py-1.5 px-2 text-fs-ink focus:outline-none focus:border-fs-ink"
                    />
                    <select
                      value={duration_hours}
                      onChange={(e) => store.setDurationHours(Number(e.target.value))}
                      className="bg-white border border-fs-border rounded-lg text-xs py-1.5 px-2 text-fs-ink focus:outline-none focus:border-fs-ink"
                    >
                      {Array.from({ length: maxHours - minHours + 1 }, (_, i) => minHours + i).map((h) => (
                        <option key={h} value={h}>
                          {h}h
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-start justify-between py-2">
                <div>
                  <p className="text-xs font-bold text-fs-ink">Guests</p>
                  <p className="text-xs text-fs-muted font-medium">
                    {Math.min(guests_count, maxGuests)} {guests_count === 1 ? "Guest" : "Guests"} (max {maxGuests})
                  </p>
                </div>
                {editingTrip && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease guests"
                      onClick={() => store.setGuestsCount(Math.max(1, guests_count - 1))}
                      className="px-2.5 py-1 bg-fs-surface hover:bg-fs-surface-muted border border-fs-border rounded text-xs font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-xs font-mono tabular-nums font-bold">{Math.min(guests_count, maxGuests)}</span>
                    <button
                      type="button"
                      aria-label="Increase guests"
                      onClick={() => store.setGuestsCount(Math.min(maxGuests, guests_count + 1))}
                      className="px-2.5 py-1 bg-fs-surface hover:bg-fs-surface-muted border border-fs-border rounded text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </div>
          </GlassCard>

          {/* 2. Add-ons & Travel Perks */}
          {hotelDetail.addons && hotelDetail.addons.length > 0 && (
            <GlassCard padding="md" className="space-y-4 border-fs-border bg-white shadow-sm rounded-2xl">
              <div>
                <h2 className="font-bold text-base text-fs-ink mb-1">Enhance Your Hourly Stay</h2>
                <p className="text-xs text-fs-muted font-medium">
                  Exclusive amenities prepared in your room prior to arrival.
                </p>
              </div>

              <div className="space-y-2.5">
                {hotelDetail.addons.map((addon) => {
                  const isSelected = selected_addons.some((a) => a.addon.id === addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddonItem(addon)}
                      className={cn(
                        "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3",
                        isSelected
                          ? "bg-fs-primary-soft/60 border-fs-primary shadow-sm ring-1 ring-fs-primary/15"
                          : "bg-white border-fs-border hover:border-fs-border-strong"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            "w-5 h-5 rounded-md border flex items-center justify-center mt-0.5 transition-colors",
                            isSelected
                              ? "bg-fs-primary border-transparent text-white"
                              : "border-fs-border-strong text-transparent"
                          )}
                        >
                          <Check size={12} strokeWidth={3} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-fs-ink">{addon.name}</p>
                          <p className="text-[11px] text-fs-muted font-medium">{addon.description}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-bold text-fs-ink flex-shrink-0">
                        +{formatINR(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </GlassCard>
          )}

          {/* 3. Payment Method */}
          <GlassCard padding="md" className="space-y-4 border-fs-border bg-white shadow-sm rounded-2xl">
            <div>
              <h2 className="font-bold text-base text-fs-ink mb-1">Choose How to Pay</h2>
              <p className="text-xs text-fs-muted font-medium">
                All transactions are encrypted with 256-bit bank-grade SSL.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("upi")}
                className={cn(
                  "p-3.5 rounded-xl border text-center cursor-pointer transition-all space-y-1",
                  paymentMethod === "upi"
                    ? "border-fs-ink bg-fs-surface shadow-sm ring-1 ring-fs-ink"
                    : "bg-white border-fs-border hover:border-fs-border-strong"
                )}
              >
                <Smartphone size={20} className="mx-auto text-fs-primary mb-1" />
                <p className="text-xs font-bold text-fs-ink">Instant UPI</p>
                <p className="text-[10px] text-fs-muted font-semibold">GPay · PhonePe · Paytm</p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("card")}
                className={cn(
                  "p-3.5 rounded-xl border text-center cursor-pointer transition-all space-y-1",
                  paymentMethod === "card"
                    ? "border-fs-ink bg-fs-surface shadow-sm ring-1 ring-fs-ink"
                    : "bg-white border-fs-border hover:border-fs-border-strong"
                )}
              >
                <CreditCard size={20} className="mx-auto text-fs-ink-secondary mb-1" />
                <p className="text-xs font-bold text-fs-ink">Card Payment</p>
                <p className="text-[10px] text-fs-muted font-semibold">Visa · Mastercard · RuPay</p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("hotel")}
                className={cn(
                  "p-3.5 rounded-xl border text-center cursor-pointer transition-all space-y-1",
                  paymentMethod === "hotel"
                    ? "border-fs-ink bg-fs-surface shadow-sm ring-1 ring-fs-ink"
                    : "bg-white border-fs-border hover:border-fs-border-strong"
                )}
              >
                <Building size={20} className="mx-auto text-fs-ink-secondary mb-1" />
                <p className="text-xs font-bold text-fs-ink">Pay at Hotel</p>
                <p className="text-[10px] text-fs-muted font-semibold">Cash or POS on check-in</p>
              </button>
            </div>
          </GlassCard>

          {/* 4. Hourly Ground Rules */}
          <div className="space-y-2 pt-2">
            <h3 className="font-bold text-sm text-fs-ink">Ground Rules for Hourly Guests</h3>
            <ul className="text-xs text-fs-muted space-y-1.5 leading-relaxed font-medium">
              <li>• Access commences strictly at your booked start time to allow UV turnover.</li>
              <li>• Maintain silent study/work atmosphere in all common corridors.</li>
              <li>• Free cancellation is supported per the property cancellation policy.</li>
            </ul>
          </div>
        </div>

        {/* ─── RIGHT COLUMN (5 COLS): STICKY PRICE SUMMARY ─── */}
        <div className="lg:col-span-5">
          <div className="sticky top-24">
            <GlassCard padding="none" className="p-5 sm:p-7 border-fs-border bg-white shadow-xl space-y-5 rounded-3xl relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-fs-primary to-fs-primary-hover" />
              {/* Hotel & Room Preview */}
              <div className="flex items-start gap-3.5 pb-4 border-b border-fs-border-subtle pt-1">
                <div className="relative w-24 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-fs-surface-muted border border-fs-border">
                  <Image
                    src={
                      hotelContext.room_image ||
                      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80"
                    }
                    alt={hotelContext.hotel_name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-fs-ink mb-0.5">
                    <Star size={11} className="fill-fs-accent text-fs-accent" />
                    <span className="font-mono tabular-nums">{hotelDetail.average_rating ?? 5}</span>
                    <span className="text-fs-muted font-medium">({hotelDetail.review_count ?? 0} reviews)</span>
                  </div>
                  <h3 className="font-bold text-sm text-fs-ink leading-snug">{hotelContext.hotel_name}</h3>
                  <p className="text-xs text-fs-muted font-semibold">{hotelContext.room_type_name}</p>
                </div>
              </div>

              {/* Instant Verification Tag */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-fs-surface border border-fs-border text-fs-ink-secondary text-xs font-semibold">
                <ShieldCheck size={16} className="text-fs-success flex-shrink-0" />
                <span>Zero waiting: Instant QR keycard delivered upon confirmation</span>
              </div>

              {/* Promo Code */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Tag size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-fs-subtle" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (e.g. DAYBREAK)"
                    className="w-full pl-8 pr-3 py-2 text-xs font-mono rounded-xl border border-fs-border bg-white text-fs-ink focus:outline-none focus:border-fs-ink uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-fs-ink text-white hover:bg-fs-ink-hover cursor-pointer"
                >
                  Apply
                </button>
              </div>

              {/* Price Details */}
              <div className="space-y-2.5 text-xs text-fs-ink-secondary">
                <h4 className="font-bold text-fs-ink text-sm">Price details</h4>
                <div className="flex justify-between">
                  <span className="font-mono tabular-nums">
                    {formatINR(hotelContext.base_hourly_rate)} × {duration_hours} hours
                  </span>
                  <span className="font-mono tabular-nums font-bold text-fs-ink">{formatINR(price.room_subtotal)}</span>
                </div>

                {price.addon_total > 0 && (
                  <div className="flex justify-between text-fs-ink font-semibold">
                    <span>Selected add-ons ({selected_addons.length})</span>
                    <span className="font-mono tabular-nums">+{formatINR(price.addon_total)}</span>
                  </div>
                )}

                {price.discount_amount > 0 && (
                  <div className="flex justify-between text-fs-success font-bold">
                    <span>Promo discount ({promoEval.code})</span>
                    <span className="font-mono tabular-nums">-{formatINR(price.discount_amount)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>Turnover sanitization buffer (30m)</span>
                  <span className="text-fs-success font-bold">FREE</span>
                </div>

                <hr className="border-fs-border my-2" />

                <div className="flex justify-between items-baseline text-sm font-bold text-fs-ink pt-1">
                  <span>Total Amount (INR)</span>
                  <span className="text-2xl font-black font-mono tabular-nums text-fs-ink">
                    {formatINR(price.total_amount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmBook}
                className="w-full py-3.5 px-6 rounded-2xl font-black text-sm bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white shadow-[0_4px_14px_rgba(232,54,99,0.28)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Lock size={15} /> {loading ? "Confirming..." : "Confirm & Reserve Stay"}
              </button>

              <p className="text-[10px] text-center text-fs-muted font-medium leading-relaxed">
                By selecting the button above, you agree to the Property Rules, Sanitization Agreement, and Fractional Stay
                Terms of Service.
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
