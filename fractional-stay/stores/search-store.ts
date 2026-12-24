import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { format } from "date-fns";
import type { SearchFilters } from "@/types";

function getLocalToday(): string {
  return format(new Date(), "yyyy-MM-dd");
}

interface SearchState {
  filters: SearchFilters;
  viewMode: "list" | "map";
  mapCenter: { lat: number; lng: number } | null;
}

interface SearchActions {
  setFilter: <K extends keyof SearchFilters>(key: K, val: SearchFilters[K]) => void;
  setFilters: (partial: Partial<SearchFilters>) => void;
  setViewMode: (mode: "list" | "map") => void;
  setMapCenter: (center: { lat: number; lng: number }) => void;
  resetFilters: () => void;
}

const makeDefaultFilters = (): SearchFilters => ({
  city: "",
  date: getLocalToday(),
  check_in_time: "10:00",
  duration_hours: 2,
  sort: "rating",
  page: 1,
  limit: 20,
});

export const useSearchStore = create<SearchState & SearchActions>()(
  immer((set) => ({
    filters: makeDefaultFilters(),
    viewMode: "list",
    mapCenter: null,
    setFilter: (key, val) => set((s) => { (s.filters as any)[key] = val; }),
    setFilters: (partial) => set((s) => { Object.assign(s.filters, partial); }),
    setViewMode: (mode) => set((s) => { s.viewMode = mode; }),
    setMapCenter: (center) => set((s) => { s.mapCenter = center; }),
    resetFilters: () => set((s) => { s.filters = makeDefaultFilters(); }),
  }))
);
