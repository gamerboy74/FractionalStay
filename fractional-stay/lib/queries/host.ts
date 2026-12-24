import { useQuery } from "@tanstack/react-query";
import type { HostProfile } from "@/types";

export function useHostQuery(hostId: string) {
  return useQuery<{ data: HostProfile }>({
    queryKey: ["host-profile", hostId],
    queryFn: async () => {
      const res = await fetch(`/api/hosts/${encodeURIComponent(hostId)}`);
      if (!res.ok) throw new Error("Failed to fetch host profile");
      return res.json();
    },
    enabled: Boolean(hostId),
    staleTime: 120_000,
  });
}
