import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, handleAuthError } from "@/lib/auth/guards";

const ClientReviewSchema = z.object({
  hotel_id: z.string().uuid("Valid hotel_id UUID is required"),
  booking_id: z.string().uuid("Valid booking_id UUID is required").optional(),
  rating: z.number().min(1).max(5),
  comment: z.string().trim().min(3, "Review comment must be at least 3 characters"),
  cleanliness_score: z.number().min(1).max(5).optional(),
  speed_score: z.number().min(1).max(5).optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();

    const { data: userReviews, error } = await supabase
      .from("reviews")
      .select(`
        *,
        hotels(name, city, images)
      `)
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: (userReviews ?? []).map((r: any) => ({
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
      })),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await requireUser();

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = ClientReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
    }

    const { hotel_id, booking_id, rating, comment } = parsed.data;

    let effectiveBookingId = booking_id;
    if (effectiveBookingId) {
      const { data: ownedBooking } = await supabase
        .from("bookings")
        .select("id")
        .eq("id", effectiveBookingId)
        .eq("customer_id", user.id)
        .eq("hotel_id", hotel_id)
        .in("status", ["COMPLETED", "CHECKED_IN"])
        .maybeSingle();

      if (!ownedBooking) {
        return NextResponse.json(
          { error: "Only completed or active stays at this property can be reviewed." },
          { status: 403 }
        );
      }
    } else {
      const { data: latestBooking } = await supabase
        .from("bookings")
        .select("id")
        .eq("customer_id", user.id)
        .eq("hotel_id", hotel_id)
        .in("status", ["COMPLETED", "CHECKED_IN"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      effectiveBookingId = latestBooking?.id;
    }

    if (!effectiveBookingId) {
      return NextResponse.json(
        { error: "No completed stay found to review for this property." },
        { status: 400 }
      );
    }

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

    if (error || !newReview) {
      return NextResponse.json(
        { error: error?.message || "Failed to publish review" },
        { status: error?.code === "23505" ? 409 : 500 }
      );
    }

    return NextResponse.json({ success: true, review: newReview }, { status: 201 });
  } catch (err) {
    return handleAuthError(err);
  }
}
