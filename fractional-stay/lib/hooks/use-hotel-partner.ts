import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useHotelPartnerStore, type HotelProfile, type HotelSettings } from "@/stores/hotel-partner-store";
import { format } from "date-fns";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────────────────────────
// Query Keys (single source of truth — prevents cache key typos)
// ─────────────────────────────────────────────────────────────────────────────
export const hotelKeys = {
  all:         ["hotel"] as const,
  profile:     () => [...hotelKeys.all, "profile"] as const,
  settings:    () => [...hotelKeys.all, "settings"] as const,
  dashboard:   () => [...hotelKeys.all, "dashboard"] as const,
  bookings:    (page?: number) => [...hotelKeys.all, "bookings", page ?? 1] as const,
  revenue:     (period?: string) => [...hotelKeys.all, "revenue", period ?? "7d"] as const,
  rooms:       () => [...hotelKeys.all, "rooms"] as const,
  reviews:     (page?: number) => [...hotelKeys.all, "reviews", page ?? 1] as const,
  staff:       () => [...hotelKeys.all, "staff"] as const,
};

// ─────────────────────────────────────────────────────────────────────────────
// Generic fetcher
// ─────────────────────────────────────────────────────────────────────────────
async function apiFetch<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Request failed: ${res.status}`);
  }
  const json = await res.json();
  // Unwrap { data: ... } envelope if present
  return (json.data !== undefined ? json.data : json) as T;
}

// ─────────────────────────────────────────────────────────────────────────────
// ① Hotel Profile
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelProfile() {
  const setProfile = useHotelPartnerStore((s) => s.setProfile);

  return useQuery<HotelProfile>({
    queryKey: hotelKeys.profile(),
    queryFn: async () => {
      const data = await apiFetch<HotelProfile>("/api/hotel/profile");
      setProfile(data);            // Mirror into Zustand for cross-page access
      return data;
    },
    staleTime: 1000 * 60 * 5,    // 5 min — profile doesn't change often
    retry: 2,
  });
}

export function useUpdateHotelProfile() {
  const qc = useQueryClient();
  const patchProfile = useHotelPartnerStore((s) => s.patchProfile);

  return useMutation({
    mutationFn: async (payload: Partial<HotelProfile>) => {
      const res = await fetch("/api/hotel/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update profile");
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      patchProfile(variables);                              // Optimistic Zustand update
      qc.invalidateQueries({ queryKey: hotelKeys.profile() });
      toast.success("Profile updated successfully!");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ①b Hotel Settings (Property Identity, Turnaround Buffer & Banking)
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelSettings() {
  const setSettings = useHotelPartnerStore((s) => s.setSettings);

  return useQuery<HotelSettings>({
    queryKey: hotelKeys.settings(),
    queryFn: async () => {
      const res = await apiFetch<any>("/api/settings?type=hotel");
      const data = res?.data || res;
      setSettings(data);
      return data;
    },
    staleTime: 1000 * 60 * 5,
    retry: 2,
  });
}

export function useUpdateHotelSettings() {
  const qc = useQueryClient();
  const patchSettings = useHotelPartnerStore((s) => s.patchSettings);

  return useMutation({
    mutationFn: async (payload: Partial<HotelSettings>) => {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "hotel", ...payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update settings");
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      patchSettings(variables);
      qc.invalidateQueries({ queryKey: hotelKeys.settings() });
      qc.invalidateQueries({ queryKey: hotelKeys.profile() });
      qc.invalidateQueries({ queryKey: hotelKeys.dashboard() });
      toast.success("Hotel configuration updated and persisted successfully!");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ② Dashboard (Today's bookings + week revenue + room count)
// ─────────────────────────────────────────────────────────────────────────────
export interface DashboardData {
  hotel:          any;
  todayBookings:  any[];
  weekBookings:   any[];
  roomCount:      number;
}

export function useHotelDashboard() {
  return useQuery<DashboardData>({
    queryKey: hotelKeys.dashboard(),
    queryFn: async () => {
      const now = new Date();
      const today    = format(now, "yyyy-MM-dd");
      const tomorrow = format(new Date(now.getTime() + 86400000), "yyyy-MM-dd");
      const week7ago = format(new Date(now.getTime() - 7 * 86400000), "yyyy-MM-dd");

      const [profileRes, todayRes, weekRes, roomRes] = await Promise.all([
        fetch("/api/hotel/profile").then(async (r) => {
          if (!r.ok) throw new Error("Failed to load partner profile");
          return r.json();
        }),
        fetch(`/api/hotel/bookings?from=${today}&to=${tomorrow}&limit=50`).then(async (r) => {
          if (!r.ok) throw new Error("Failed to load today's bookings");
          return r.json();
        }),
        fetch(`/api/hotel/bookings?from=${week7ago}&to=${tomorrow}&limit=200`).then(async (r) => {
          if (!r.ok) throw new Error("Failed to load weekly bookings");
          return r.json();
        }),
        fetch("/api/rooms?mine=true&count=true").then(async (r) => {
          if (!r.ok) throw new Error("Failed to load rooms");
          return r.json();
        }),
      ]);

      return {
        hotel:         profileRes.data    || {},
        todayBookings: todayRes.data      || todayRes.bookings || [],
        weekBookings:  weekRes.data       || weekRes.bookings  || [],
        roomCount:     roomRes.count ?? roomRes.total ?? (Array.isArray(roomRes.data) ? roomRes.data.length : 0),
      };
    },
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 60,
    retry: 1,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ③ Bookings (paginated)
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelBookings(page = 1, limit = 20) {
  return useQuery({
    queryKey: hotelKeys.bookings(page),
    queryFn: () => apiFetch<any>(`/api/hotel/bookings?page=${page}&limit=${limit}`),
    staleTime: 1000 * 30,
    placeholderData: (prev) => prev,  // Keep showing old data while fetching next page
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ④ Revenue
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelRevenue(period = "7d") {
  return useQuery({
    queryKey: hotelKeys.revenue(period),
    queryFn: () => apiFetch<any>(`/api/hotel/revenue?period=${period}`),
    staleTime: 1000 * 60 * 2,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ Rooms
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelRooms() {
  return useQuery({
    queryKey: hotelKeys.rooms(),
    queryFn: () => apiFetch<any[]>("/api/rooms?mine=true"),
    staleTime: 1000 * 60 * 5,
  });
}

export function useCreateRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to create room");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: hotelKeys.rooms() });
      qc.invalidateQueries({ queryKey: hotelKeys.dashboard() });
      toast.success("Room created!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: any) => {
      const res = await fetch(`/api/rooms/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to update room");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: hotelKeys.rooms() });
      qc.invalidateQueries({ queryKey: hotelKeys.dashboard() });
      toast.success("Room updated!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑥ Reviews
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelReviews(page = 1) {
  return useQuery({
    queryKey: hotelKeys.reviews(page),
    queryFn: () => apiFetch<any>(`/api/hotel/reviews?page=${page}&limit=10`),
    staleTime: 1000 * 60 * 5,
    placeholderData: (prev) => prev,
  });
}

export function useReplyToReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reviewId, reply }: { reviewId: string; reply: string }) => {
      const res = await fetch("/api/hotel/reviews/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review_id: reviewId, reply }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to post reply");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...hotelKeys.all, "reviews"] });
      toast.success("Reply posted!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑦ Staff
// ─────────────────────────────────────────────────────────────────────────────
export function useHotelStaff() {
  return useQuery({
    queryKey: hotelKeys.staff(),
    queryFn: () => apiFetch<any>("/api/hotel/staff"),
    staleTime: 1000 * 60 * 5,
  });
}
