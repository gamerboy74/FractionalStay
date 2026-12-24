import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { buildCheckInAt, buildCheckOutAt } from "@/lib/utils";
import type { HotelSearchResult } from "@/types";
import { fetchRankingConfigMap, applySearchRanking } from "@/lib/hotel/ranking-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const city           = searchParams.get("city")?.trim() ?? "";
  const q              = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const rawDate        = searchParams.get("date")?.trim();
  const date           = rawDate || new Date().toISOString().slice(0, 10);
  const rawTime        = searchParams.get("check_in_time")?.trim();
  const check_in_time  = rawTime || "10:00";
  const rawDuration    = Number(searchParams.get("duration_hours") ?? "2");
  const duration_hours = Math.max(1, Math.min(24, isNaN(rawDuration) ? 2 : rawDuration));
  const sort           = searchParams.get("sort") ?? "rating";

  const rawMinPrice    = searchParams.get("min_price");
  const rawMaxPrice    = searchParams.get("max_price");
  const min_price      = rawMinPrice && !isNaN(Number(rawMinPrice)) ? Number(rawMinPrice) : undefined;
  const max_price      = rawMaxPrice && !isNaN(Number(rawMaxPrice)) ? Number(rawMaxPrice) : undefined;

  const category       = searchParams.get("category")?.trim();
  const amenitiesRaw   = searchParams.get("amenities")?.trim() ?? "";
  const requiredAmenities = amenitiesRaw
    ? amenitiesRaw.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean)
    : [];

  const rawPage        = Number(searchParams.get("page") ?? "1");
  const rawLimit       = Number(searchParams.get("limit") ?? "20");
  const page           = Math.max(1, isNaN(rawPage) ? 1 : rawPage);
  const limit          = Math.min(50, Math.max(1, isNaN(rawLimit) ? 20 : rawLimit));

  try {
    const admin = createServiceClient();

    const checkInIso  = buildCheckInAt(date, check_in_time);
    const checkOutIso = buildCheckOutAt(checkInIso, duration_hours);
    const checkInMs   = new Date(checkInIso).getTime();
    const checkOutMs  = new Date(checkOutIso).getTime();
    const bufferMs    = 30 * 60 * 1000;
    const bufferedCheckIn  = new Date(checkInMs - bufferMs).toISOString();
    const bufferedCheckOut = new Date(checkOutMs + bufferMs).toISOString();

    let hotelQuery = admin
      .from("hotels")
      .select(`
        id, name, address, city, lat, lng, star_rating, images, amenities, category,
        is_paused_today, verification_status,
        room_types!inner(
          id, name, capacity, base_hourly_rate, min_hours, max_hours, images, amenities, is_active,
          rooms(id, status)
        )
      `)
      .eq("is_active", true)
      .not("approved_at", "is", null)
      .eq("is_paused_today", false);

    if (city && city.toLowerCase() !== "all" && city.toLowerCase() !== "all cities") {
      const escapedCity = city.replace(/[%_]/g, "");
      if (escapedCity) {
        hotelQuery = hotelQuery.ilike("city", `%${escapedCity}%`);
      }
    }

    if (category && category !== "all") {
      if (category === "transit") {
        hotelQuery = hotelQuery.in("category", ["hotel", "guest_house"]);
      } else if (category === "work") {
        hotelQuery = hotelQuery.in("category", ["hotel", "dormitory", "serviced_apartment", "apartment"]);
      } else {
        hotelQuery = hotelQuery.eq("category", category);
      }
    }

    if (min_price !== undefined) {
      hotelQuery = hotelQuery.gte("room_types.base_hourly_rate", min_price);
    }
    if (max_price !== undefined) {
      hotelQuery = hotelQuery.lte("room_types.base_hourly_rate", max_price);
    }

    const { data: hotels, error } = await hotelQuery;

    if (error || !hotels || hotels.length === 0) {
      return NextResponse.json(
        { data: [], total: 0 },
        { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
      );
    }

    const approvedHotels = hotels.filter(
      (h: any) => !h.verification_status || h.verification_status === "APPROVED"
    );
    const hotelIds = approvedHotels.map((h: any) => h.id);

    if (hotelIds.length === 0) {
      return NextResponse.json({ data: [], total: 0 });
    }

    const [reviewAggsRes, existingBookingsRes, rankingMap] = await Promise.all([
      admin
        .from("reviews")
        .select("hotel_id, rating")
        .in("hotel_id", hotelIds)
        .eq("is_published", true),
      admin
        .from("bookings")
        .select("room_id")
        .in("hotel_id", hotelIds)
        .not("status", "in", "(CANCELLED,EXPIRED,NO_SHOW)")
        .lt("check_in_at", bufferedCheckOut)
        .gt("check_out_at", bufferedCheckIn),
      fetchRankingConfigMap(hotelIds),
    ]);

    const bookedRoomIds = new Set((existingBookingsRes.data ?? []).map((b: any) => b.room_id));

    const reviewMap: Record<string, { total: number; count: number }> = {};
    for (const r of reviewAggsRes.data ?? []) {
      if (!reviewMap[r.hotel_id]) reviewMap[r.hotel_id] = { total: 0, count: 0 };
      reviewMap[r.hotel_id].total += r.rating;
      reviewMap[r.hotel_id].count += 1;
    }

    let results: HotelSearchResult[] = approvedHotels
      .map((h: any) => {
        const agg = reviewMap[h.id] ?? { total: 0, count: 0 };
        const avgRating = agg.count > 0 ? parseFloat((agg.total / agg.count).toFixed(1)) : (h.star_rating || 5);
        const ranking = rankingMap.get(h.id);

        const roomTypes = (h.room_types ?? [])
          .filter((rt: any) => rt.is_active !== false)
          .filter((rt: any) => duration_hours >= (rt.min_hours ?? 1) && duration_hours <= (rt.max_hours ?? 24))
          .map((rt: any) => {
            const rooms: any[] = rt.rooms ?? [];
            const availableRooms = rooms.filter(
              (r: any) => r.status === "available" && !bookedRoomIds.has(r.id)
            );
            return {
              room_type_id:          rt.id,
              name:                  rt.name,
              capacity:              rt.capacity,
              hourly_rate:           Number(rt.base_hourly_rate),
              available_rooms_count: availableRooms.length,
              images:                rt.images ?? [],
              amenities:             rt.amenities ?? [],
              min_hours:             rt.min_hours,
              max_hours:             rt.max_hours,
            };
          })
          .filter((rt: any) => rt.available_rooms_count > 0);

        return {
          hotel_id:           h.id,
          hotel_name:         h.name,
          city:               h.city,
          address:            h.address,
          lat:                h.lat,
          lng:                h.lng,
          star_rating:        h.star_rating || 5,
          distance_km:        null,
          images:             h.images ?? [],
          average_rating:     avgRating,
          review_count:       agg.count,
          amenities:          h.amenities ?? [],
          ranking_multiplier: ranking?.rankingMultiplier ?? 1.0,
          is_pinned_city:     ranking?.isPinnedCity ?? false,
          badge_label:        ranking?.badgeLabel,
          room_types:         roomTypes,
        };
      })
      .filter((h) => h.room_types.length > 0)
      .filter((h) => {
        if (requiredAmenities.length > 0) {
          const hotelAmenities = (h.amenities ?? []).map((a: string) => a.toLowerCase());
          const allMatched = requiredAmenities.every((req) =>
            hotelAmenities.some((ha: string) => ha.includes(req))
          );
          if (!allMatched) return false;
        }
        if (q) {
          const hay = `${h.hotel_name} ${h.city} ${h.address}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    // Sort BEFORE pagination so ordering is consistent across pages
    if (sort === "rating" || sort === "recommended") {
      results = applySearchRanking(results, sort, rankingMap);
    } else if (sort === "price_asc") {
      results.sort((a, b) => {
        const minA = Math.min(...a.room_types.map((r) => r.hourly_rate));
        const minB = Math.min(...b.room_types.map((r) => r.hourly_rate));
        return minA - minB;
      });
    } else if (sort === "price_desc") {
      results.sort((a, b) => {
        const minA = Math.min(...a.room_types.map((r) => r.hourly_rate));
        const minB = Math.min(...b.room_types.map((r) => r.hourly_rate));
        return minB - minA;
      });
    }

    const total = results.length;
    const offset = (page - 1) * limit;
    const paged = results.slice(offset, offset + limit);

    return NextResponse.json(
      { data: paged, total },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: any) {
    console.error("[api/search GET] Error:", err);
    return NextResponse.json(
      { error: "Database query failed", data: [], total: 0 },
      { status: 500 }
    );
  }
}
