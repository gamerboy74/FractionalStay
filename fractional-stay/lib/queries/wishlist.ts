import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SavedHotel } from "@/types";
import { toast } from "sonner";

export function useWishlistQuery() {
  return useQuery<{ data: SavedHotel[] }>({
    queryKey: ["user-wishlist"],
    queryFn: async () => {
      const res = await fetch("/api/wishlist");
      if (!res.ok) throw new Error("Failed to fetch wishlist");
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useToggleWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ hotelId, isCurrentlySaved }: { hotelId: string; isCurrentlySaved: boolean }) => {
      if (isCurrentlySaved) {
        const res = await fetch(`/api/wishlist?hotel_id=${encodeURIComponent(hotelId)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Failed to remove from wishlist");
        }
        return res.json();
      } else {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hotel_id: hotelId }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Failed to add to wishlist");
        }
        return res.json();
      }
    },
    onMutate: async ({ hotelId, isCurrentlySaved }) => {
      await queryClient.cancelQueries({ queryKey: ["user-wishlist"] });
      const previous = queryClient.getQueryData<{ data: SavedHotel[] }>(["user-wishlist"]);

      if (previous && isCurrentlySaved) {
        queryClient.setQueryData<{ data: SavedHotel[] }>(["user-wishlist"], {
          data: previous.data.filter((h) => h.hotel_id !== hotelId),
        });
      }

      return { previous };
    },
    onSuccess: (data) => {
      toast.success(data.is_saved ? "Saved to your Wishlist!" : "Removed from your Wishlist");
      queryClient.invalidateQueries({ queryKey: ["user-wishlist"] });
    },
    onError: (err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["user-wishlist"], context.previous);
      }
      toast.error(err instanceof Error ? err.message : "Failed to update wishlist");
    },
  });
}

export function useRemoveWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (hotelId: string) => {
      const res = await fetch(`/api/wishlist?hotel_id=${encodeURIComponent(hotelId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to remove from wishlist");
      }
      return res.json();
    },
    onMutate: async (hotelId) => {
      await queryClient.cancelQueries({ queryKey: ["user-wishlist"] });
      const previous = queryClient.getQueryData<{ data: SavedHotel[] }>(["user-wishlist"]);

      if (previous) {
        queryClient.setQueryData<{ data: SavedHotel[] }>(["user-wishlist"], {
          data: previous.data.filter((h) => h.hotel_id !== hotelId),
        });
      }

      return { previous };
    },
    onSuccess: () => {
      toast.success("Removed from your saved wishlist.");
      queryClient.invalidateQueries({ queryKey: ["user-wishlist"] });
    },
    onError: (err, _hotelId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["user-wishlist"], context.previous);
      }
      toast.error(err instanceof Error ? err.message : "Failed to remove from wishlist");
    },
  });
}
