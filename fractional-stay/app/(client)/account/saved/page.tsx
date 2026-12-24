"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  Heart,
  Star,
  MapPin,
  Clock,
  ArrowRight,
  Trash2,
  Sparkles,
  Zap,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { toast } from "sonner";
import { useWishlistQuery, useRemoveWishlistMutation } from "@/lib/queries";
import type { SavedHotel } from "@/types";


export default function AccountSavedPage() {
  const { data: wishlistResponse, isLoading: isWishlistLoading } = useWishlistQuery();
  const removeWishlistMutation = useRemoveWishlistMutation();

  const savedHotels: SavedHotel[] = wishlistResponse?.data ?? [];

  function removeHotel(id: string) {
    removeWishlistMutation.mutate(id);
  }

  return (
    <div className="min-h-dvh pt-4 pb-20 max-w-6xl mx-auto px-3 sm:px-6 text-fs-ink">
      <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6">
        {/* Header */}
        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fs-primary-soft border border-fs-primary/20 text-xs font-bold text-fs-primary mb-2">
              <Heart size={13} className="fill-fs-primary text-fs-primary" />
              <span>Personal Wishlist</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-fs-ink tracking-tight">
              Saved Hourly Stays
            </h1>
            <p className="text-xs text-neutral-500 font-medium mt-0.5">
              Your bookmarked suites, airport transit pods, and daytime work hubs ready for fast-track booking.
            </p>
          </div>

          <Link
            href="/search"
            className="text-xs font-bold text-neutral-700 hover:text-black hover:underline self-start"
          >
            ← Explore More Stays
          </Link>
        </motion.div>

        {/* Saved Grid */}
        <motion.div variants={fadeUp}>
          {isWishlistLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="bg-white border border-neutral-200 rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm animate-pulse"
                >
                  <div className="aspect-[4/3] sm:aspect-[16/10] bg-neutral-200" />
                  <div className="p-2.5 sm:p-5 space-y-2 sm:space-y-3">
                    <div className="h-3 sm:h-4 bg-neutral-200 rounded w-1/3" />
                    <div className="h-4 sm:h-5 bg-neutral-200 rounded w-2/3" />
                    <div className="h-3 sm:h-4 bg-neutral-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : savedHotels.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-3xl p-12 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto">
                <Heart size={28} />
              </div>
              <h3 className="font-extrabold text-base text-fs-ink">Your Wishlist is Empty</h3>
              <p className="text-xs text-fs-muted max-w-sm mx-auto font-medium">
                Tap the heart icon on any hotel card or suite detail page to save it for your next layover or focus workday.
              </p>
              <div className="pt-2">
                <Link
                  href="/search"
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold shadow-md transition-colors inline-flex items-center gap-2"
                >
                  <span>Browse Hourly Stays</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-6">
              {savedHotels.map((hotel) => (
                <div
                  key={hotel.id}
                  className="bg-white border border-neutral-200 rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm hover:border-black transition-all flex flex-col group"
                >
                  {/* Image & Badges */}
                  <Link href={`/hotels/${hotel.id}`} className="relative aspect-[4/3] sm:aspect-[16/10] overflow-hidden block">
                    <Image
                      src={hotel.image}
                      alt={hotel.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[calc(100%-2.75rem)] truncate px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white/95 text-black font-extrabold text-[9px] sm:text-[10px] shadow">
                      {hotel.tag}
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${hotel.name} from saved`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        removeHotel(hotel.id);
                      }}
                      className="absolute top-2 right-2 sm:top-3 sm:right-3 p-1.5 sm:p-2 rounded-full bg-white/95 text-neutral-700 hover:text-red-500 shadow transition-colors cursor-pointer"
                      title="Remove from saved"
                    >
                      <Trash2 size={12} className="sm:w-3.5 sm:h-3.5" />
                    </button>
                  </Link>

                  {/* Info */}
                  <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2 sm:space-y-4 min-w-0">
                    <Link href={`/hotels/${hotel.id}`} className="block min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 text-[10px] sm:text-xs mb-1">
                        <span className="text-neutral-500 font-medium flex items-center gap-0.5 sm:gap-1 truncate">
                          <MapPin size={10} className="sm:w-3 sm:h-3 flex-shrink-0" /> {hotel.city}
                        </span>
                        <span className="font-extrabold text-black flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
                          <Star size={10} className="fill-amber-500 text-amber-500 sm:w-3 sm:h-3" /> {hotel.rating}
                          <span className="hidden sm:inline text-neutral-400 font-normal">({hotel.reviewsCount})</span>
                        </span>
                      </div>
                      <h4 className="font-extrabold text-[13px] sm:text-base text-fs-ink group-hover:underline line-clamp-2 sm:line-clamp-1">
                        {hotel.name}
                      </h4>

                      {hotel.bufferSanitized && (
                        <p className="hidden sm:flex text-[11px] text-fs-success font-bold items-center gap-1 mt-1.5">
                          <Sparkles size={12} /> 30-min UV buffer certified
                        </p>
                      )}
                    </Link>

                    {/* Rate & Reserve CTA */}
                    <div className="flex items-baseline justify-between gap-1 pt-2 sm:pt-3 border-t border-fs-border-subtle">
                      <div className="min-w-0">
                        <span className="text-sm sm:text-lg font-black text-fs-ink tabular-nums">{formatINR(hotel.hourlyRate)}</span>
                        <span className="text-[10px] sm:text-xs text-fs-muted font-medium">/hr</span>
                      </div>

                      <Link
                        href={`/hotels/${hotel.id}`}
                        className="hidden sm:inline-flex px-4 py-2 rounded-full bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold shadow transition-colors items-center gap-1"
                      >
                        <span>Reserve</span>
                        <ArrowRight size={12} />
                      </Link>
                      <Link
                        href={`/hotels/${hotel.id}`}
                        className="sm:hidden text-[10px] font-black text-fs-primary flex-shrink-0"
                      >
                        Book →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
