import { createServiceClient } from "@/lib/supabase/server";

export interface HotelRankingConfig {
  hotelId: string;
  rankingMultiplier: number; // 0.5 (Demoted), 1.0 (Normal), 1.25 (Boosted), 1.5 (Flagship)
  isPinnedCity: boolean;
  badgeLabel?: string;
}

export const DEFAULT_RANKING_CONFIG = (hotelId: string): HotelRankingConfig => ({
  hotelId,
  rankingMultiplier: 1.0,
  isPinnedCity: false,
});

function mapRow(row: any): HotelRankingConfig {
  return {
    hotelId: row.hotel_id,
    rankingMultiplier: Number(row.boost_multiplier ?? 1.0),
    isPinnedCity: Boolean(row.is_pinned),
    badgeLabel: row.pin_label || undefined,
  };
}

function tierForMultiplier(multiplier: number): "STANDARD" | "FEATURED" | "FLAGSHIP" {
  if (multiplier >= 1.5) return "FLAGSHIP";
  if (multiplier >= 1.2) return "FEATURED";
  return "STANDARD";
}

export async function fetchHotelRankingConfig(hotelId: string): Promise<HotelRankingConfig> {
  if (!hotelId) return DEFAULT_RANKING_CONFIG(hotelId);
  try {
    const admin = createServiceClient();
    const { data, error } = await admin
      .from("hotel_ranking_configs")
      .select("hotel_id, boost_multiplier, is_pinned, pin_label")
      .eq("hotel_id", hotelId)
      .maybeSingle();

    if (!error && data) {
      return mapRow(data);
    }
  } catch {
    // Graceful fallback if table hasn't been migrated yet
  }
  return DEFAULT_RANKING_CONFIG(hotelId);
}

export async function fetchRankingConfigMap(
  hotelIds: string[]
): Promise<Map<string, HotelRankingConfig>> {
  const map = new Map<string, HotelRankingConfig>();
  if (hotelIds.length === 0) return map;

  try {
    const admin = createServiceClient();
    const { data, error } = await admin
      .from("hotel_ranking_configs")
      .select("hotel_id, boost_multiplier, is_pinned, pin_label")
      .in("hotel_id", hotelIds);

    if (!error && data) {
      for (const row of data) {
        map.set(row.hotel_id, mapRow(row));
      }
    }
  } catch {
    // Graceful fallback
  }
  return map;
}

export async function saveHotelRankingConfig(
  hotelId: string,
  config: Partial<Omit<HotelRankingConfig, "hotelId">>
): Promise<HotelRankingConfig> {
  const current = await fetchHotelRankingConfig(hotelId);
  const updated: HotelRankingConfig = {
    ...current,
    ...config,
    hotelId,
  };

  const admin = createServiceClient();
  const { data, error } = await admin
    .from("hotel_ranking_configs")
    .upsert(
      {
        hotel_id: hotelId,
        visibility_tier: tierForMultiplier(updated.rankingMultiplier),
        boost_multiplier: updated.rankingMultiplier,
        is_pinned: updated.isPinnedCity,
        pin_label: updated.badgeLabel || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "hotel_id" }
    )
    .select("hotel_id, boost_multiplier, is_pinned, pin_label")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRow(data);
}

/**
 * Multi-factor search ranking algorithm:
 * Score = (BaseRating * Multiplier) + (isPinned ? 1000 : 0) + (ReviewCount * 0.02)
 */
export function applySearchRanking<T extends { hotel_id: string; average_rating: number; review_count: number }>(
  items: T[],
  sortType: string = "rating",
  configMap?: Map<string, HotelRankingConfig>
): T[] {
  if (sortType !== "rating" && sortType !== "recommended") {
    return items;
  }

  return [...items].sort((a, b) => {
    const configA = configMap?.get(a.hotel_id) ?? DEFAULT_RANKING_CONFIG(a.hotel_id);
    const configB = configMap?.get(b.hotel_id) ?? DEFAULT_RANKING_CONFIG(b.hotel_id);

    const scoreA =
      (a.average_rating || 4.5) * (configA.rankingMultiplier || 1.0) +
      (configA.isPinnedCity ? 1000 : 0) +
      Math.min(a.review_count || 0, 100) * 0.02;

    const scoreB =
      (b.average_rating || 4.5) * (configB.rankingMultiplier || 1.0) +
      (configB.isPinnedCity ? 1000 : 0) +
      Math.min(b.review_count || 0, 100) * 0.02;

    return scoreB - scoreA;
  });
}
