import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { HotelSearchResult } from "@/types";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || "all";
  const limit = Math.min(20, Math.max(1, Number(searchParams.get("limit") || "8")));

  try {
    const supabase = await createClient();

    let query = supabase
      .from("hotels")
      .select(`
        id, name, address, city, lat, lng, star_rating, images, amenities, category,
        room_types!inner(
          id, name, capacity, base_hourly_rate, min_hours, max_hours, images, amenities,
          rooms(id, status)
        ),
        reviews(rating)
      `)
      .eq("is_active", true)
      .not("approved_at", "is", null);

    if (category && category !== "all") {
      if (category === "transit") {
        query = query.or("name.ilike.%transit%,address.ilike.%aerocity%,address.ilike.%airport%,address.ilike.%bkc%");
      } else if (category === "work") {
        query = query.or("name.ilike.%tech%,name.ilike.%hub%,name.ilike.%innovation%,description.ilike.%work%");
      } else if (category === "exam") {
        query = query.or("name.ilike.%haven%,name.ilike.%retreat%,description.ilike.%soundproof%,description.ilike.%exam%");
      } else if (category === "luxury") {
        query = query.gte("star_rating", 5);
      }
    }

    query = query.order("star_rating", { ascending: false }).limit(limit);

    const { data: hotels, error } = await query;

    if (error) {
      console.error("[api/hotels/featured] DB query error:", error);
      return NextResponse.json(
        { data: [], total: 0, error: error.message },
        { status: 500 }
      );
    }

    const results: HotelSearchResult[] = (hotels || []).map((h: any) => {
      const revs = h.reviews ?? [];
      const avgRating = revs.length > 0
        ? parseFloat((revs.reduce((s: number, r: any) => s + r.rating, 0) / revs.length).toFixed(1))
        : (h.star_rating || 5);

      return {
        hotel_id: h.id,
        hotel_name: h.name,
        city: h.city,
        address: h.address,
        lat: h.lat,
        lng: h.lng,
        star_rating: h.star_rating || 5,
        distance_km: 1.2,
        images: h.images ?? [],
        average_rating: avgRating,
        review_count: revs.length,
        amenities: h.amenities ?? [],
        room_types: (h.room_types ?? []).map((rt: any) => ({
          room_type_id: rt.id,
          name: rt.name,
          capacity: rt.capacity,
          hourly_rate: Number(rt.base_hourly_rate),
          available_rooms_count: (rt.rooms ?? []).filter((r: any) => r.status === "available").length || 1,
          images: rt.images ?? [],
          amenities: rt.amenities ?? [],
          min_hours: rt.min_hours,
          max_hours: rt.max_hours,
        })),
      };
    });

    return NextResponse.json(
      { data: results, total: results.length },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      }
    );
  } catch (err: any) {
    console.error("[api/hotels/featured] Server exception:", err);
    return NextResponse.json(
      { data: [], total: 0, error: "Internal server error" },
      { status: 500 }
    );
  }
}
