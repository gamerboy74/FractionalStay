import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const ReplySchema = z.object({
  review_id: z.string().uuid().optional(),
  reviewId: z.string().uuid().optional(),
  reply: z.string().trim().min(2, "Reply cannot be empty"),
}).refine((d) => Boolean(d.review_id || d.reviewId), {
  message: "review_id is required",
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const targetHotelId = new URL(request.url).searchParams.get("hotel_id") || hotelId;

    if (!targetHotelId) {
      return NextResponse.json({ success: true, data: [] });
    }

    await verifyHotelAccess(targetHotelId, ctx);
    const admin = createServiceClient();

    const { data: dbReviews, error } = await admin
      .from("reviews")
      .select(`
        id, rating, comment, reply, reply_at, created_at,
        profiles!customer_id(full_name, avatar_url),
        bookings(duration_hours, room_types(name))
      `)
      .eq("hotel_id", targetHotelId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const formatted = (dbReviews ?? []).map((r: any) => ({
      id: r.id,
      customer_name: r.profiles?.full_name || "Verified Guest",
      stay_date: new Date(r.created_at).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      duration_hours: r.bookings?.duration_hours || 4,
      room_name: r.bookings?.room_types?.name || "Hourly Suite",
      rating: r.rating,
      uv_cleanliness_rating: r.rating,
      comment: r.comment || "",
      tags: ["Verified Stay"],
      host_response: r.reply
        ? {
            responded_at: r.reply_at
              ? new Date(r.reply_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })
              : "Recently",
            comment: r.reply,
          }
        : undefined,
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  return handleReply(request);
}

export async function PATCH(request: NextRequest) {
  return handleReply(request);
}

async function handleReply(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const rawBody = await request.json().catch(() => null);
    if (!rawBody) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = ReplySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const reviewId = (parsed.data.review_id || parsed.data.reviewId)!;
    const { reply } = parsed.data;
    const admin = createServiceClient();

    const { data: review, error: fetchErr } = await admin
      .from("reviews")
      .select("id, hotel_id")
      .eq("id", reviewId)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    await verifyHotelAccess(review.hotel_id, ctx);

    const nowIso = new Date().toISOString();
    const { error: updateErr } = await admin
      .from("reviews")
      .update({
        reply,
        reply_at: nowIso,
      })
      .eq("id", reviewId)
      .eq("hotel_id", review.hotel_id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      review_id: reviewId,
      reply,
      responded_at: nowIso,
      message: "Host reply successfully published!",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
