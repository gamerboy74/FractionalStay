"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  SlidersHorizontal,
  List,
  Map as MapIcon,
  X,
  MapPin,
  Clock,
  Sparkles,
  Zap,
  GraduationCap,
  Plane,
  Briefcase,
  Smile,
  Compass,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { HotelCardSkeleton } from "@/components/ui/skeleton";
import { HotelCard } from "@/components/hotel/hotel-card";
import { SearchFiltersPanel } from "@/components/hotel/search-filters";
import { useSearchStore } from "@/stores/search-store";
import { useHotelsSearchQuery } from "@/lib/queries";
import { fadeUp, staggerChildren } from "@/lib/motion";
import { formatINR, cn } from "@/lib/utils";
import type { SearchFilters } from "@/types";

const SEARCH_CATEGORIES = [
  { id: "all", label: "All Stays", icon: Compass },
  { id: "transit", label: "Airport Transit", icon: Plane },
  { id: "exam", label: "Exam Focus Pods", icon: GraduationCap },
  { id: "work", label: "Executive Work", icon: Briefcase },
  { id: "dayuse", label: "Day-Use & Nap", icon: Smile },
  { id: "fast", label: "30-Sec QR Entry", icon: Zap },
];

const POPULAR_CITIES = ["All Cities", "Mumbai", "Bengaluru", "Delhi", "Hyderabad", "Pune"];
const DURATION_PACKS = [
  { hours: 2, label: "2h · Power Rest" },
  { hours: 4, label: "4h · Focus Work" },
  { hours: 6, label: "6h · Transit Layover" },
  { hours: 8, label: "8h · Full Day" },
];

function SearchContent() {
  const params = useSearchParams();
  const { filters, setFilters, viewMode, setViewMode } = useSearchStore();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [hoveredHotelId, setHoveredHotelId] = useState<string | null>(null);

  // Sync URL params into Zustand store whenever URL params change
  useEffect(() => {
    const fromUrl: Partial<SearchFilters> = {};
    const urlCity = params.get("city");
    const urlQ = params.get("q");
    const urlCategory = params.get("category");
    const urlDate = params.get("date");
    const urlTime = params.get("check_in_time");
    const urlDuration = params.get("duration_hours");

    if (urlCity !== null) fromUrl.city = urlCity;
    if (urlQ !== null) fromUrl.q = urlQ;
    if (urlDate) fromUrl.date = urlDate;
    if (urlTime) fromUrl.check_in_time = urlTime;
    if (urlDuration && !isNaN(Number(urlDuration))) fromUrl.duration_hours = Number(urlDuration);
    if (urlCategory) setSelectedCategory(urlCategory);

    if (Object.keys(fromUrl).length > 0) {
      setFilters(fromUrl);
    }
  }, [params, setFilters]);

  const {
    data: searchResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useHotelsSearchQuery({
    ...filters,
    category:
      selectedCategory === "transit" || selectedCategory === "work"
        ? selectedCategory
        : filters.category,
  });

  const rawHotels = searchResponse?.data ?? [];

  const hotels = rawHotels.filter((h) => {
    if (selectedCategory === "all") return true;
    if (selectedCategory === "transit")
      return (
        h.hotel_name.toLowerCase().includes("transit") ||
        h.address.toLowerCase().includes("airport") ||
        h.amenities.some((a) => a.toLowerCase().includes("airport"))
      );
    if (selectedCategory === "exam")
      return (
        h.hotel_name.toLowerCase().includes("hub") ||
        h.amenities.some(
          (a) =>
            a.toLowerCase().includes("acoustic") ||
            a.toLowerCase().includes("soundproof") ||
            a.toLowerCase().includes("work")
        )
      );
    if (selectedCategory === "work")
      return h.amenities.some((a) => a.toLowerCase().includes("work") || a.toLowerCase().includes("wi-fi"));
    if (selectedCategory === "fast")
      return h.amenities.some((a) => a.toLowerCase().includes("check-in") || a.toLowerCase().includes("lock"));
    return true;
  });

  // Compute map pin coordinates from actual lat/lng bounds when available
  const lats = hotels.map((h) => Number(h.lat)).filter((n) => !isNaN(n) && n !== 0);
  const lngs = hotels.map((h) => Number(h.lng)).filter((n) => !isNaN(n) && n !== 0);
  const minLat = lats.length ? Math.min(...lats) : 0;
  const maxLat = lats.length ? Math.max(...lats) : 0;
  const minLng = lngs.length ? Math.min(...lngs) : 0;
  const maxLng = lngs.length ? Math.max(...lngs) : 0;

  return (
    <div className="min-h-dvh pt-2 pb-24 text-fs-ink">
      {/* ─── 1. CATEGORIES BAR ─── */}
      <div className="border-b border-fs-border-subtle bg-white sticky top-18 z-30 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 py-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {SEARCH_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold transition-all duration-200 border whitespace-nowrap cursor-pointer",
                    isActive
                      ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                      : "bg-white text-fs-muted border-fs-border hover:text-fs-ink hover:border-fs-ink"
                  )}
                >
                  <Icon size={14} className={isActive ? "text-fs-primary" : "text-fs-muted"} />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
            aria-expanded={filtersOpen}
            className={cn(
              "px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-2 border transition-all flex-shrink-0 cursor-pointer",
              filtersOpen ? "bg-fs-ink text-white border-fs-ink" : "bg-white text-fs-ink border-fs-border hover:border-fs-ink"
            )}
          >
            {filtersOpen ? <X size={14} /> : <SlidersHorizontal size={14} />}
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* ─── 2. CITY CHIPS & STREAMLINED DURATION ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 my-6">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white border border-fs-border p-3 sm:p-4 rounded-2xl shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
            {POPULAR_CITIES.map((c) => {
              const isSelected = (c === "All Cities" && !filters.city) || filters.city === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilters({ city: c === "All Cities" ? "" : c })}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border cursor-pointer",
                    isSelected
                      ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                      : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:border-fs-ink"
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-fs-muted flex items-center gap-1 font-semibold">
              <Clock size={12} className="text-fs-primary" /> Package:
            </span>
            {DURATION_PACKS.map((pkg) => (
              <button
                key={pkg.hours}
                type="button"
                onClick={() => setFilters({ duration_hours: pkg.hours })}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer",
                  filters.duration_hours === pkg.hours
                    ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                    : "bg-white border-fs-border text-fs-muted hover:text-fs-ink hover:border-fs-ink"
                )}
              >
                {pkg.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── MOBILE FILTERS DRAWER ─── */}
      {filtersOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <span className="font-bold text-sm text-fs-ink">Refine Search</span>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-lg hover:bg-fs-surface cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <SearchFiltersPanel />
          </div>
        </div>
      )}

      {/* ─── 3. RESULTS & SPLIT MAP VIEW ─── */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex gap-6">
          {/* Desktop Filters Sidebar */}
          {filtersOpen && (
            <motion.aside
              className="hidden lg:block w-72 flex-shrink-0"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <SearchFiltersPanel />
            </motion.aside>
          )}

          {/* Center Listings Container */}
          <div
            className={cn(
              "flex-1 min-w-0 transition-all",
              viewMode === "map" && "hidden lg:block lg:w-1/2"
            )}
          >
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-[var(--color-text-muted)]">
                {isLoading || isFetching
                  ? "Updating room availability…"
                  : isError
                  ? "Unable to load properties"
                  : `Showing ${hotels.length} verified hourly ${hotels.length === 1 ? "suite" : "suites"}`}
              </p>
              <span className="text-xs text-neutral-900 flex items-center gap-1 font-bold">
                <Sparkles size={12} /> Transparent Hourly Rates
              </span>
            </div>

            {isLoading ? (
              <div
                className={cn(
                  "grid gap-2.5 sm:gap-5",
                  viewMode === "map" ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"
                )}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <HotelCardSkeleton key={i} />
                ))}
              </div>
            ) : isError ? (
              <div className="text-center py-16 bg-white rounded-3xl p-8 border border-neutral-200 space-y-3">
                <AlertCircle size={32} className="mx-auto text-fs-danger" />
                <h3 className="text-base font-bold text-neutral-900">Could not load hourly stays</h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                  Something went wrong while querying available rooms. Please try again.
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 bg-fs-ink text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  <RefreshCw size={13} /> Retry Search
                </button>
              </div>
            ) : hotels.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl p-8 border border-neutral-200">
                <p className="text-4xl mb-4">🏨</p>
                <h3 className="text-lg font-bold mb-2 text-neutral-900">No matching hourly rooms found</h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                  We couldn&apos;t find available slots for this duration and city. Try selecting another city or changing your time slot.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilters({ city: "", q: "", min_price: undefined, max_price: undefined, amenities: [], duration_hours: 2 });
                    setSelectedCategory("all");
                  }}
                  className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md cursor-pointer"
                >
                  View All Available Rooms
                </button>
              </div>
            ) : (
              <motion.div
                className={cn(
                  "grid gap-2.5 sm:gap-5",
                  viewMode === "map" ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"
                )}
                variants={staggerChildren}
                initial="hidden"
                animate="visible"
              >
                {hotels.map((h) => (
                  <motion.div
                    key={h.hotel_id}
                    variants={fadeUp}
                    onMouseEnter={() => setHoveredHotelId(h.hotel_id)}
                    onMouseLeave={() => setHoveredHotelId(null)}
                    className={cn(
                      "transition-all duration-300 rounded-2xl",
                      hoveredHotelId === h.hotel_id && "ring-2 ring-fs-primary"
                    )}
                  >
                    <HotelCard hotel={h} filters={filters} />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </div>

          {/* ─── 4. INTERACTIVE SPLIT MAP VIEW (Mobile + Desktop) ─── */}
          {viewMode === "map" && (
            <div className="w-full lg:w-1/2 flex-shrink-0 static lg:sticky lg:top-36 h-[65dvh] lg:h-[calc(100dvh-160px)] rounded-3xl overflow-hidden border border-fs-border relative p-4 bg-white">
              <div className="absolute inset-0 bg-fs-surface overflow-hidden">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(var(--color-fs-ink)_1px,transparent_1px)] [background-size:24px_24px]" />
                <div className="absolute inset-0 bg-gradient-to-t from-white/70 via-transparent to-white/40" />

                {hotels.map((h, i) => {
                  const cheapest = h.room_types[0]?.hourly_rate ?? 399;
                  const isHovered = hoveredHotelId === h.hotel_id;
                  const hasCoords = maxLat > minLat && maxLng > minLng && h.lat && h.lng;
                  const topPos = hasCoords
                    ? 18 + (1 - (Number(h.lat) - minLat) / (maxLat - minLat)) * 64
                    : 20 + ((i * 27) % 65);
                  const leftPos = hasCoords
                    ? 15 + ((Number(h.lng) - minLng) / (maxLng - minLng)) * 70
                    : 18 + ((i * 37) % 68);

                  return (
                    <Link
                      key={h.hotel_id}
                      href={`/hotels/${h.hotel_id}`}
                      style={{ top: `${topPos}%`, left: `${leftPos}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10 group"
                      onMouseEnter={() => setHoveredHotelId(h.hotel_id)}
                      onMouseLeave={() => setHoveredHotelId(null)}
                    >
                      <div
                        className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-black transition-all duration-300 shadow-md border flex items-center gap-1",
                          isHovered
                            ? "bg-fs-ink text-white scale-125 z-20 border-fs-ink shadow-[0_4px_20px_rgba(0,0,0,0.25)]"
                            : "bg-white text-fs-ink border-fs-border hover:scale-110 shadow-sm hover:border-fs-ink"
                        )}
                      >
                        {formatINR(cheapest)}/hr
                      </div>

                      {isHovered && (
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2.5 rounded-xl border border-fs-border bg-white shadow-2xl pointer-events-none z-30 text-fs-ink">
                          <p className="font-bold text-xs text-fs-ink truncate">{h.hotel_name}</p>
                          <p className="text-[10px] text-fs-muted truncate">{h.address}</p>
                          <div className="flex items-center justify-between mt-1 text-[10px]">
                            <span className="text-fs-primary font-bold">★ {h.average_rating.toFixed(1)}</span>
                            <span className="text-fs-ink font-extrabold">{formatINR(cheapest)}/hr</span>
                          </div>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>

              <div className="absolute top-4 left-4 px-3 py-1.5 rounded-xl text-xs font-bold text-fs-ink border border-fs-border bg-white/95 z-20 flex items-center gap-1.5 shadow-sm">
                <MapPin size={13} className="text-fs-primary" />
                <span>Showing locations in {filters.city || "All Regions"}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── 5. FLOATING "SHOW MAP" BUTTON ─── */}
      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-40">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === "map" ? "list" : "map")}
          className="bg-fs-ink text-white text-xs font-black px-6 py-3.5 rounded-full shadow-2xl flex items-center gap-2 border border-fs-ink hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
        >
          {viewMode === "map" ? (
            <>
              <List size={16} /> Show list
            </>
          ) : (
            <>
              <MapIcon size={16} /> Show map
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh pt-12 max-w-7xl mx-auto px-3 sm:px-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <HotelCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
