import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { BookingWithDetails } from "@/types";
import { toast } from "sonner";

export function useBookingsQuery() {
  return useQuery<{ data: BookingWithDetails[] }>({
    queryKey: ["customer-bookings"],
    queryFn: async () => {
      const res = await fetch("/api/bookings");
      if (!res.ok) throw new Error("Failed to fetch bookings");
      return res.json();
    },
    staleTime: 30_000,
  });
}

export interface CreateBookingParams {
  hotel_id: string;
  room_type_id: string;
  check_in_at: string;
  check_out_at: string;
  duration_hours: number;
  guests_count: number;
  payment_method?: string;
  addon_ids?: string[];
  promo_code?: string | null;
  notes?: string;
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateBookingParams) => {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Booking failed");
      }
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["hotel-detail", variables.hotel_id] });
      queryClient.invalidateQueries({ queryKey: ["hotels-search"] });
      queryClient.invalidateQueries({ queryKey: ["search-hotels"] });
      queryClient.invalidateQueries({ queryKey: ["hotel"] });
    },
  });
}

export function useCancelBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, reason }: { bookingId: string; reason?: string }) => {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to cancel booking");
      }
      return data;
    },
    onMutate: async ({ bookingId }) => {
      await queryClient.cancelQueries({ queryKey: ["customer-bookings"] });
      const previous = queryClient.getQueryData<{ data: BookingWithDetails[] }>(["customer-bookings"]);

      if (previous) {
        queryClient.setQueryData<{ data: BookingWithDetails[] }>(["customer-bookings"], {
          data: previous.data.map((b) =>
            b.id === bookingId ? { ...b, status: "CANCELLED" as const } : b
          ),
        });
      }

      return { previous };
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Booking cancelled successfully.");
    },
    onError: (err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["customer-bookings"], context.previous);
      }
      toast.error(err instanceof Error ? err.message : "Failed to cancel booking");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["hotels-search"] });
      queryClient.invalidateQueries({ queryKey: ["search-hotels"] });
      queryClient.invalidateQueries({ queryKey: ["hotel"] });
    },
  });
}

export function useExtendBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, additionalHours }: { bookingId: string; additionalHours: number }) => {
      const res = await fetch(`/api/bookings/${bookingId}/extend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additional_hours: additionalHours }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to extend booking");
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Stay extended successfully!");
      queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["hotel"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to extend booking");
    },
  });
}
