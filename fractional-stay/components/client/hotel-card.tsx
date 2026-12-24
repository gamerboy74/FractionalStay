"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Star, MapPin, Heart, ChevronLeft, ChevronRight, Zap, Award } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import { cardHover, fadeUp } from "@/lib/motion";
import { formatINR, cn } from "@/lib/utils";
import { useWishlistQuery, useToggleWishlistMutation } from "@/lib/queries";
import type { HotelSearchResult, SearchFilters } from "@/types";

interface HotelCardProps {
  hotel: HotelSearchResult;
  filters?: Partial<SearchFilters>;
}

export function HotelCard({ hotel, filters }: HotelCardProps) {
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const { data: wishlistRes } = useWishlistQuery();
  const toggleWishlist = useToggleWishlistMutation();

  const isSaved = (wishlistRes?.data ?? []).some((w) => w.hotel_id === hotel.hotel_id);

  const images =
    hotel.images.length > 0
      ? hotel.images
      : ["https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80"];

  const cheapest = hotel.room_types.reduce(
    (min, rt) => (rt.hourly_rate < min.hourly_rate ? rt : min),
    hotel.room_types[0]
  );

  const duration = filters?.duration_hours ?? 2;
  const hourlyRate = cheapest?.hourly_rate ?? 399;
  const estimatedTotal = hourlyRate * duration;

  const validDate =
    filters?.date && filters.date.trim()
      ? filters.date.trim()
      : format(new Date(), "yyyy-MM-dd");
  const validTime =
    filters?.check_in_time && filters.check_in_time.trim()
      ? filters.check_in_time.trim()
      : "10:00";

  const queryStr = filters
    ? new URLSearchParams({
        date: validDate,
        check_in_time: validTime,
        duration_hours: String(duration),
      }).toString()
    : "";

  const detailHref = `/hotels/${hotel.hotel_id}${queryStr ? `?${queryStr}` : ""}`;

  function handlePrevImage(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setActiveImgIndex((p) => (p - 1 + images.length) % images.length);
  }

  function handleNextImage(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setActiveImgIndex((p) => (p + 1) % images.length);
  }

  function handleToggleSave(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist.mutate({ hotelId: hotel.hotel_id, isCurrentlySaved: isSaved });
  }

  return (
    <motion.article
      className="relative overflow-hidden h-full flex flex-col group rounded-2xl border border-fs-border hover:border-fs-border-strong transition-all duration-300 bg-white shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)]"
      {...cardHover}
      variants={fadeUp}
    >
      {/* Photo Carousel Container (buttons are siblings of Link, not nested inside <a>) */}
      <div className="relative aspect-[4/3] sm:aspect-auto sm:h-52 lg:h-56 w-full overflow-hidden bg-fs-surface">
        <Link href={detailHref} className="block w-full h-full">
          <Image
            src={images[activeImgIndex] ?? images[0]}
            alt={hotel.hotel_name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10" />
        </Link>

        {hotel.badge_label || hotel.is_pinned_city ? (
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[calc(100%-3rem)] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full flex items-center gap-1 text-[9px] sm:text-[11px] font-black bg-fs-primary text-white border border-white/20 backdrop-blur-md shadow-md pointer-events-none">
            <Zap size={10} className="text-white fill-white flex-shrink-0" />
            <span className="truncate">{hotel.badge_label || "Featured"}</span>
          </div>
        ) : hotel.average_rating >= 4.8 ? (
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[calc(100%-3rem)] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full flex items-center gap-1 text-[9px] sm:text-[11px] font-black bg-white/95 text-fs-ink border border-fs-border backdrop-blur-md shadow-sm pointer-events-none">
            <Award size={10} className="text-fs-primary flex-shrink-0" />
            <span className="truncate">Top rated</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleToggleSave}
          disabled={toggleWishlist.isPending}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 p-1.5 sm:p-2 rounded-full bg-white/90 shadow-sm hover:scale-110 active:scale-95 transition-all duration-200 z-10 cursor-pointer"
          aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
        >
          <Heart
            size={14}
            className={cn(
              "sm:w-4 sm:h-4 transition-colors",
              isSaved ? "fill-fs-primary text-fs-primary" : "text-fs-ink hover:text-fs-primary"
            )}
          />
        </button>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-black shadow-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 hover:bg-white z-10 cursor-pointer"
              aria-label="Previous photo"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-black shadow-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 hover:bg-white z-10 cursor-pointer"
              aria-label="Next photo"
            >
              <ChevronRight size={16} />
            </button>

            <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 flex items-center gap-1 z-10 pointer-events-none bg-black/40 backdrop-blur-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full">
              {images.slice(0, 5).map((_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "rounded-full transition-all duration-300",
                    idx === activeImgIndex ? "w-2 h-1 sm:w-2.5 sm:h-1.5 bg-white" : "w-1 h-1 sm:w-1.5 sm:h-1.5 bg-white/60"
                  )}
                />
              ))}
            </div>
          </>
        )}

        <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 flex items-center gap-1 text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2.5 py-0.5 rounded-full bg-fs-ink/90 text-white shadow-sm pointer-events-none">
          <Zap size={9} className="fill-white flex-shrink-0" />
          <span className="sm:hidden">QR Entry</span>
          <span className="hidden sm:inline">Instant QR Turnstile</span>
        </div>
      </div>

      {/* Content Info Link */}
      <Link href={detailHref} className="p-2.5 sm:p-4 flex flex-col flex-1 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-0.5 sm:gap-2 mb-1">
          <h3 className="font-extrabold text-[13px] sm:text-sm leading-snug line-clamp-2 sm:line-clamp-1 text-fs-ink group-hover:text-fs-ink-secondary transition-colors">
            {hotel.hotel_name}
          </h3>
          <div className="flex items-center gap-0.5 sm:gap-1 text-[11px] sm:text-xs font-bold text-fs-ink flex-shrink-0">
            <Star size={11} className="fill-fs-ink text-fs-ink sm:w-3 sm:h-3" />
            <span>{hotel.average_rating.toFixed(1)}</span>
            <span className="text-[10px] sm:text-[11px] text-fs-muted font-normal">({hotel.review_count})</span>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[11px] sm:text-xs text-fs-muted mb-2 sm:mb-2.5 min-w-0">
          <MapPin size={10} className="flex-shrink-0 text-fs-muted sm:w-[11px] sm:h-[11px]" />
          <span className="truncate">{hotel.address}</span>
          {hotel.distance_km != null && (
            <span className="hidden sm:inline ml-auto text-[11px] font-bold text-fs-ink flex-shrink-0">
              {hotel.distance_km.toFixed(1)} km
            </span>
          )}
        </div>

        <div className="hidden sm:flex flex-wrap gap-1.5 mb-4">
          {hotel.amenities.slice(0, 3).map((a) => (
            <span
              key={a}
              className="px-2 py-0.5 text-[10px] text-fs-ink-secondary bg-fs-surface border border-fs-border-subtle rounded-md font-medium"
            >
              {a}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-2 sm:pt-3 border-t border-fs-border-subtle flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-0.5 sm:gap-1">
              <span className="text-sm sm:text-base font-black text-fs-ink tabular-nums">{formatINR(hourlyRate)}</span>
              <span className="text-[10px] sm:text-xs text-fs-muted font-medium">/hr</span>
            </div>
            <p className="text-[9px] sm:text-[10px] text-fs-muted font-medium truncate">
              {formatINR(estimatedTotal)} · {duration}h
            </p>
          </div>

          <div className="hidden sm:block text-xs px-3.5 py-2 rounded-xl font-bold bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white group-hover:from-fs-primary-hover group-hover:to-fs-primary-deep transition-all shadow-sm flex-shrink-0">
            Book Slot
          </div>
          <span className="sm:hidden text-[10px] font-black text-fs-primary flex-shrink-0">
            Book →
          </span>
        </div>
      </Link>
    </motion.article>
  );
}
