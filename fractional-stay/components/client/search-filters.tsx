"use client";

import { useSearchStore } from "@/stores/search-store";
import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

const AMENITIES = ["WiFi", "AC", "TV", "Parking", "Food", "Gym", "Pool", "Laundry", "Work Desk"];
const SORT_OPTIONS = [
  { value: "rating",     label: "Top Rated" },
  { value: "price_asc",  label: "Price ↑" },
  { value: "price_desc", label: "Price ↓" },
  { value: "distance",   label: "Nearest" },
];

export function SearchFiltersPanel() {
  const { filters, setFilter } = useSearchStore();

  function toggleAmenity(a: string) {
    const current = filters.amenities ?? [];
    const updated = current.includes(a) ? current.filter((x) => x !== a) : [...current, a];
    setFilter("amenities", updated.length ? updated : undefined);
  }

  return (
    <GlassCard padding="md" className="sticky top-36 space-y-6 border-fs-border bg-white shadow-sm">
      <h3 className="font-bold text-fs-ink">Filters</h3>

      {/* Sort */}
      <div>
        <label className="text-xs text-fs-muted mb-2 block font-medium">Sort by</label>
        <div className="grid grid-cols-2 gap-2">
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.value}
              onClick={() => setFilter("sort", o.value as any)}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer",
                filters.sort === o.value
                  ? "bg-fs-ink text-white border-fs-ink shadow-sm"
                  : "bg-white border-fs-border text-fs-ink-secondary hover:border-fs-ink hover:text-fs-ink"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price range */}
      <div>
        <label className="text-xs text-fs-muted mb-2 block font-medium">Price per hour (₹)</label>
        <div className="flex items-center gap-2 text-xs text-fs-ink font-medium">
          <span>₹{filters.min_price ?? 200}</span>
          <input
            type="range"
            min={200}
            max={2000}
            step={50}
            value={filters.max_price ?? 2000}
            onChange={(e) => setFilter("max_price", Number(e.target.value))}
            className="flex-1 accent-fs-primary"
          />
          <span>₹{filters.max_price ?? 2000}</span>
        </div>
      </div>

      {/* Amenities */}
      <div>
        <label className="text-xs text-fs-muted mb-2 block font-medium">Amenities</label>
        <div className="flex flex-wrap gap-1.5">
          {AMENITIES.map((a) => {
            const active = (filters.amenities ?? []).includes(a);
            return (
              <button
                key={a}
                onClick={() => toggleAmenity(a)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer",
                  active
                    ? "bg-fs-primary text-white border-fs-primary"
                    : "border-fs-border text-fs-ink-secondary hover:border-fs-ink hover:text-fs-ink"
                )}
              >
                {a}
              </button>
            );
          })}
        </div>
      </div>
    </GlassCard>
  );
}
