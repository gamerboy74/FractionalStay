import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { z } from "zod";

const CreateReviewSchema = z.object({
  hotel_id: z.string().uuid("Invalid hotel ID"),
  booking_id: z.string().uuid("Invalid booking ID").optional(),
  rating: z.number().min(1).max(5),
  comment: z.string().min(3, "Review comment must be at least 3 characters"),
  cleanliness_score: z.number().min(1).max(5).optional(),
  speed_score: z.number().min(1).max(5).optional(),
  uv_cleanliness_endorsed: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const hotelId = searchParams.get("hotel_id");
  const isUserQuery = searchParams.get("user") === "true";

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // 1. User reviews query
    if (isUserQuery) {
      if (!user) {
        return NextResponse.json({ data: [], pending: [] });
      }

      // Parallel fetch: submitted reviews + completed bookings for pending reviews
      const [userReviewsRes, completedBookingsRes] = await Promise.all([
        supabase
          .from("reviews")
          .select(`
            id, rating, comment, reply, reply_at, created_at, hotel_id, booking_id,
            hotels(id, name, city, images)
          `)
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("bookings")
          .select(`
            id, hotel_id, duration_hours, check_in_at, check_out_at,
            hotels(id, name, city, images),
            room_types(name)
          `)
          .eq("customer_id", user.id)
          .in("status", ["COMPLETED", "CHECKED_IN"])
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const submitted = (userReviewsRes.data ?? []).map((r: any) => ({
        id: r.id,
        hotel_name: r.hotels?.name || "FractionalStay Partner",
        stay_date: new Date(r.created_at).toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        rating: r.rating,
        uv_cleanliness_endorsed: true,
        comment: r.comment,
        host_response: r.reply,
      }));

      // Calculate unreviewed completed bookings
      const reviewedBookingIds = new Set((userReviewsRes.data ?? []).map((r: any) => r.booking_id).filter(Boolean));
      const pending = (completedBookingsRes.data ?? [])
        .filter((b: any) => !reviewedBookingIds.has(b.id))
        .map((b: any) => ({
          id: b.id,
          hotel_id: b.hotel_id,
          hotel_name: b.hotels?.name || "Verified Hourly Stay",
          city: b.hotels?.city || "",
          room_name: b.room_types?.name || "Hourly Suite",
          date: `${new Date(b.check_in_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}, ${new Date(b.check_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
          duration_hours: Number(b.duration_hours),
          image: b.hotels?.images?.[0] || "",
        }));

      return NextResponse.json({ data: submitted, pending });
    }

    // 2. Hotel reviews query (public-safe projection via server client)
    if (hotelId) {
      const admin = createServiceClient();
      const { data: hotelReviews, error } = await admin
        .from("reviews")
        .select(`
          id, rating, comment, reply, reply_at, created_at,
          profiles!customer_id(full_name, avatar_url)
        `)
        .eq("hotel_id", hotelId)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error(`[api/reviews GET] Error for hotel ${hotelId}:`, error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const formatted = (hotelReviews ?? []).map((r: any) => ({
        id: r.id,
        author: r.profiles?.full_name || "Verified Guest",
        role: "Verified Guest",
        stayTag: "Verified Hourly Stay",
        rating: r.rating,
        date: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
        comment: r.comment,
        reply: r.reply,
        avatar: r.profiles?.avatar_url || null,
      }));

      return NextResponse.json({ data: formatted });
    }

    return NextResponse.json({ data: [] });
  } catch (err: any) {
    console.error("[api/reviews GET] Exception:", err);
    return NextResponse.json({ error: "Internal server error", data: [] }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const parsed = CreateReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }

  const { hotel_id, booking_id, rating, comment } = parsed.data;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to submit a review" }, { status: 401 });
    }

    // Verify booking belongs to user + hotel and is completed/checked-in
    let effectiveBookingId = booking_id;
    if (effectiveBookingId) {
      const { data: verifiedBooking } = await supabase
        .from("bookings")
        .select("id")
        .eq("id", effectiveBookingId)
        .eq("customer_id", user.id)
        .eq("hotel_id", hotel_id)
        .in("status", ["COMPLETED", "CHECKED_IN"])
        .maybeSingle();

      if (!verifiedBooking) {
        return NextResponse.json(
          { error: "Only completed or active stays at this property can be reviewed." },
          { status: 403 }
        );
      }
    } else {
      const { data: recentBooking } = await supabase
        .from("bookings")
        .select("id")
        .eq("customer_id", user.id)
        .eq("hotel_id", hotel_id)
        .in("status", ["COMPLETED", "CHECKED_IN"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      effectiveBookingId = recentBooking?.id;
    }

    if (!effectiveBookingId) {
      return NextResponse.json({ error: "No completed stay found to review for this hotel." }, { status: 400 });
    }

    // Insert review in database
    const { data: newReview, error } = await supabase
      .from("reviews")
      .insert({
        booking_id: effectiveBookingId,
        hotel_id,
        customer_id: user.id,
        rating,
        comment,
        is_published: true,
      })
      .select()
      .single();

    if (error) {
      console.error("[api/reviews POST] Database error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, review: newReview }, { status: 201 });
  } catch (err: any) {
    console.error("[api/reviews POST] Exception:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
