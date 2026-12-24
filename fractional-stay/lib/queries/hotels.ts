import { useQuery } from "@tanstack/react-query";
import type { HotelSearchResult, HotelDetail, SearchFilters } from "@/types";

export function useHotelsSearchQuery(filters: Partial<SearchFilters>) {
  return useQuery<{ data: HotelSearchResult[]; total: number }>({
    queryKey: [
      "hotels-search",
      filters.city,
      filters.q,
      filters.date,
      filters.check_in_time,
      filters.duration_hours,
      filters.min_price,
      filters.max_price,
      filters.category,
      filters.amenities?.join(",") ?? "",
      filters.sort,
      filters.page,
      filters.limit,
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (filters.city) qs.set("city", filters.city);
      if (filters.q) qs.set("q", filters.q);
      if (filters.date) qs.set("date", filters.date);
      if (filters.check_in_time) qs.set("check_in_time", filters.check_in_time);
      if (filters.duration_hours) qs.set("duration_hours", String(filters.duration_hours));
      if (filters.min_price !== undefined) qs.set("min_price", String(filters.min_price));
      if (filters.max_price !== undefined) qs.set("max_price", String(filters.max_price));
      if (filters.category) qs.set("category", filters.category);
      if (filters.amenities?.length) qs.set("amenities", filters.amenities.join(","));
      if (filters.sort) qs.set("sort", filters.sort);
      if (filters.page) qs.set("page", String(filters.page));
      if (filters.limit) qs.set("limit", String(filters.limit));

      const res = await fetch(`/api/search?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch hotels");
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useFeaturedHotelsQuery(category: string = "all", duration: number = 4) {
  return useQuery<{ data: HotelSearchResult[]; total: number }>({
    queryKey: ["featured-hotels", category, duration],
    queryFn: async () => {
      const qs = new URLSearchParams({
        category,
        duration_hours: String(duration),
        limit: "8",
      });
      const res = await fetch(`/api/hotels/featured?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch featured hotels");
      return res.json();
    },
    staleTime: 120_000,
  });
}

export function useHotelDetailQuery(hotelId: string, initialData?: HotelDetail) {
  return useQuery<{ data: HotelDetail }>({
    queryKey: ["hotel-detail", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/hotels/${hotelId}`);
      if (!res.ok) throw new Error("Failed to fetch hotel details");
      return res.json();
    },
    enabled: Boolean(hotelId),
    initialData: initialData ? { data: initialData } : undefined,
    staleTime: 60_000,
  });
}
