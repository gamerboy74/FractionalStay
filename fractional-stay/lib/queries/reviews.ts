import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReviewSubmission } from "@/types";
import { toast } from "sonner";

export interface UserReviewsResponse {
  data: {
    id: string;
    hotel_name: string;
    stay_date: string;
    rating: number;
    uv_cleanliness_endorsed: boolean;
    comment: string;
    host_response?: string;
  }[];
  pending: {
    id: string;
    hotel_id: string;
    hotel_name: string;
    city: string;
    room_name: string;
    date: string;
    duration_hours: number;
    image: string;
  }[];
}

export function useHotelReviewsQuery(hotelId: string) {
  return useQuery<{ data: any[] }>({
    queryKey: ["hotel-reviews", hotelId],
    queryFn: async () => {
      const res = await fetch(`/api/reviews?hotel_id=${encodeURIComponent(hotelId)}`);
      if (!res.ok) throw new Error("Failed to fetch hotel reviews");
      return res.json();
    },
    enabled: Boolean(hotelId),
    staleTime: 60_000,
  });
}

export function useUserReviewsQuery() {
  return useQuery<UserReviewsResponse>({
    queryKey: ["user-reviews"],
    queryFn: async () => {
      const res = await fetch("/api/reviews?user=true");
      if (!res.ok) throw new Error("Failed to fetch user reviews");
      return res.json();
    },
    staleTime: 30_000,
  });
}

export function useSubmitReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (review: ReviewSubmission) => {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit review");
      return data;
    },
    onSuccess: (_data, variables) => {
      toast.success("Thank you! Your verified review has been posted.");
      queryClient.invalidateQueries({ queryKey: ["hotel-reviews", variables.hotel_id] });
      queryClient.invalidateQueries({ queryKey: ["hotel-detail", variables.hotel_id] });
      queryClient.invalidateQueries({ queryKey: ["user-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["host-profile"] });
      queryClient.invalidateQueries({ queryKey: ["featured-hotels"] });
      queryClient.invalidateQueries({ queryKey: ["hotels-search"] });
      queryClient.invalidateQueries({ queryKey: ["search-hotels"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to post review");
    },
  });
}
