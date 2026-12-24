import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { createServiceClient } from "@/lib/supabase/server";

const ReplySchema = z.object({
  review_id: z.string().uuid().optional(),
  reviewId: z.string().uuid().optional(),
  reply: z.string().trim().min(2, "Reply cannot be empty"),
}).refine((d) => Boolean(d.review_id || d.reviewId), {
  message: "review_id is required",
});

/**
 * POST /api/hotel/reviews/reply
 * Hotel Owner/Staff posting response to a guest review
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = ReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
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
    const { error } = await admin
      .from("reviews")
      .update({ reply, reply_at: nowIso })
      .eq("id", reviewId)
      .eq("hotel_id", review.hotel_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      review_id: reviewId,
      reply,
      responded_at: nowIso,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
