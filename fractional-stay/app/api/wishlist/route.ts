import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { SavedHotel } from "@/types";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ data: [] });
    }

    const { data: wishlists, error } = await supabase
      .from("wishlists")
      .select(`
        id, hotel_id, created_at,
        hotels(
          id, name, city, address, star_rating, images, category,
          room_types(base_hourly_rate),
          reviews(rating)
        )
      `)
      .eq("user_id", user.id);

    if (error) {
      // Table might not be migrated yet or empty
      console.warn("[api/wishlist GET] Notice:", error.message);
      return NextResponse.json({ data: [] });
    }

    const mapped: SavedHotel[] = (wishlists ?? []).map((w: any) => {
      const h = w.hotels;
      const reviews = h?.reviews ?? [];
      const rating = reviews.length > 0
        ? parseFloat((reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length).toFixed(1))
        : (h?.star_rating || 5);

      const roomRates = (h?.room_types ?? []).map((rt: any) => Number(rt.base_hourly_rate)).filter((r: number) => !isNaN(r));
      const minHourlyRate = roomRates.length > 0 ? Math.min(...roomRates) : 399;

      return {
        id: w.hotel_id,
        hotel_id: w.hotel_id,
        name: h?.name || "Verified Hourly Stay",
        city: h?.city || "",
        image: h?.images?.[0] || "",
        rating,
        reviewsCount: reviews.length,
        hourlyRate: minHourlyRate,
        tag: "Saved Hourly Stay",
        bufferSanitized: true,
      };
    });

    return NextResponse.json({ data: mapped });
  } catch (err: any) {
    console.error("[api/wishlist GET] Error:", err);
    return NextResponse.json({ data: [] });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const hotel_id = body.hotel_id;

  if (!hotel_id) {
    return NextResponse.json({ error: "Missing hotel_id" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to save hotels to your wishlist" }, { status: 401 });
    }

    // Verify hotel exists in database
    const { data: hotel, error: hotelErr } = await supabase
      .from("hotels")
      .select("id, name, city, star_rating, images, room_types(base_hourly_rate), reviews(rating)")
      .eq("id", hotel_id)
      .maybeSingle();

    if (hotelErr || !hotel) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    // Insert wishlist bookmark
    const { error: insertErr } = await supabase
      .from("wishlists")
      .upsert({ user_id: user.id, hotel_id })
      .select()
      .maybeSingle();

    if (insertErr) {
      console.warn("[api/wishlist POST] Notice:", insertErr.message);
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    const reviews = hotel.reviews ?? [];
    const rating = reviews.length > 0
      ? parseFloat((reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length).toFixed(1))
      : (hotel.star_rating || 5);

    const roomRates = (hotel.room_types ?? []).map((rt: any) => Number(rt.base_hourly_rate)).filter((r: number) => !isNaN(r));
    const minHourlyRate = roomRates.length > 0 ? Math.min(...roomRates) : 399;

    const savedItem: SavedHotel = {
      id: hotel_id,
      hotel_id,
      name: hotel.name,
      city: hotel.city,
      image: hotel.images?.[0] || "",
      rating,
      reviewsCount: reviews.length,
      hourlyRate: minHourlyRate,
      tag: "Saved Hourly Stay",
      bufferSanitized: true,
    };

    return NextResponse.json({ success: true, saved: savedItem, is_saved: true });
  } catch (err: any) {
    console.error("[api/wishlist POST] Exception:", err);
    return NextResponse.json({ error: "Failed to save to wishlist" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const hotel_id = searchParams.get("hotel_id");

  if (!hotel_id) {
    return NextResponse.json({ error: "hotel_id required" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error: deleteErr } = await supabase
      .from("wishlists")
      .delete()
      .eq("user_id", user.id)
      .eq("hotel_id", hotel_id);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, hotel_id, is_saved: false });
  } catch (err: any) {
    console.error("[api/wishlist DELETE] Exception:", err);
    return NextResponse.json({ error: "Failed to remove from wishlist" }, { status: 500 });
  }
}
