import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";

/**
 * GET /api/admin/reviews
 * SuperAdmin platform-wide reviews listing with filter support
 */
export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAdmin();
    const admin = createServiceClient();
    const { searchParams } = new URL(request.url);

    const ratingParam = searchParams.get("rating");
    const statusParam = searchParams.get("status"); // "published" | "hidden" | "all"
    const searchParam = searchParams.get("search")?.toLowerCase().trim();

    // Query reviews with related hotels and customer profiles
    let query = admin
      .from("reviews")
      .select(`
        id, rating, comment, reply, reply_at, is_published, created_at, hotel_id, customer_id, booking_id,
        hotels(id, name, city, category),
        profiles!customer_id(full_name, phone, avatar_url)
      `)
      .order("created_at", { ascending: false })
      .limit(200);

    if (ratingParam && ratingParam !== "ALL") {
      const r = parseInt(ratingParam, 10);
      if (!isNaN(r)) query = query.eq("rating", r);
    }

    if (statusParam === "published") {
      query = query.eq("is_published", true);
    } else if (statusParam === "hidden") {
      query = query.eq("is_published", false);
    }

    const { data: reviews, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let items = (reviews ?? []).map((r: any) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      reply: r.reply,
      reply_at: r.reply_at,
      is_published: r.is_published ?? true,
      created_at: r.created_at,
      hotel_id: r.hotel_id,
      hotel_name: r.hotels?.name || "Verified Partner Property",
      hotel_city: r.hotels?.city || "India",
      hotel_category: r.hotels?.category || "hotel",
      customer_id: r.customer_id,
      customer_name: r.profiles?.full_name || "Verified Guest",
      customer_phone: r.profiles?.phone || "-",
      booking_id: r.booking_id,
    }));

    if (searchParam) {
      items = items.filter(
        (item: any) =>
          item.customer_name.toLowerCase().includes(searchParam) ||
          item.hotel_name.toLowerCase().includes(searchParam) ||
          item.hotel_city.toLowerCase().includes(searchParam) ||
          (item.comment && item.comment.toLowerCase().includes(searchParam))
      );
    }

    return NextResponse.json({ success: true, data: items });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/reviews GET] Exception:", err);
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/reviews
 * Toggle review visibility (publish/hide) or moderate text
 */
export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();
    const body = await request.json().catch(() => null);

    if (!body || !body.reviewId) {
      return NextResponse.json({ error: "Missing reviewId" }, { status: 400 });
    }

    const updatePayload: Record<string, any> = {};
    if (typeof body.is_published === "boolean") {
      updatePayload.is_published = body.is_published;
    }
    if (typeof body.comment === "string") {
      updatePayload.comment = body.comment;
    }

    const { data, error } = await admin
      .from("reviews")
      .update(updatePayload)
      .eq("id", body.reviewId)
      .select()
      .single();

    if (error) {
      console.warn("[api/admin/reviews PATCH] DB error:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, review: data });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/reviews PATCH] Exception:", err);
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/reviews
 * Delete fraudulent or abusive review permanently
 */
export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();
    const { searchParams } = new URL(request.url);
    const reviewId = searchParams.get("reviewId");

    if (!reviewId) {
      return NextResponse.json({ error: "Missing reviewId" }, { status: 400 });
    }

    const { error } = await admin
      .from("reviews")
      .delete()
      .eq("id", reviewId);

    if (error) {
      console.warn("[api/admin/reviews DELETE] DB error:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedId: reviewId });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/reviews DELETE] Exception:", err);
    return NextResponse.json({ error: "Failed to delete review" }, { status: 500 });
  }
}
