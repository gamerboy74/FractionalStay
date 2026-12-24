import { NextResponse, type NextRequest } from "next/server";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { fetchHotelRankingConfig } from "@/lib/hotel/ranking-store";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * GET /api/hotel/visibility
 * Returns search ranking tier, multiplier, and live property readiness checklist.
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId: contextHotelId } = await getHotelPartnerContext();
    const requestedHotelId = new URL(request.url).searchParams.get("hotel_id");
    const hotelId = requestedHotelId || contextHotelId;

    if (!hotelId) {
      return NextResponse.json({ error: "No active hotel property found" }, { status: 400 });
    }

    await verifyHotelAccess(hotelId, ctx);
    const admin = createServiceClient();

    const [config, hotelRes, bookingsRes, reviewsRes] = await Promise.all([
      fetchHotelRankingConfig(hotelId),
      admin
        .from("hotels")
        .select("id, images, is_active, verification_status, is_paused_today")
        .eq("id", hotelId)
        .maybeSingle(),
      admin
        .from("bookings")
        .select("id, status", { count: "exact" })
        .eq("hotel_id", hotelId),
      admin
        .from("reviews")
        .select("rating")
        .eq("hotel_id", hotelId)
        .eq("is_published", true),
    ]);

    const hotel = hotelRes.data;
    const bookings = bookingsRes.data ?? [];
    const completedOrCheckedIn = bookings.filter((b: any) =>
      ["CHECKED_IN", "COMPLETED"].includes(b.status)
    ).length;
    const turnstileRate = bookings.length > 0
      ? `${Math.round((completedOrCheckedIn / bookings.length) * 100)}%`
      : "100%";

    const reviews = reviewsRes.data ?? [];
    const avgRating = reviews.length > 0
      ? (reviews.reduce((s: number, r: any) => s + Number(r.rating), 0) / reviews.length).toFixed(1)
      : "5.0";

    const hasPhotos = Array.isArray(hotel?.images) && hotel.images.length > 0;
    const isApproved = Boolean(hotel?.is_active && hotel?.verification_status === "APPROVED");

    const visibilityReport = {
      hotelId,
      multiplier: config.rankingMultiplier,
      isPinned: config.isPinnedCity,
      badgeLabel: config.badgeLabel || "Standard Verified Listing",
      estimatedCityRank: config.isPinnedCity
        ? "#1 Hero Spotlight"
        : config.rankingMultiplier >= 1.25
        ? "Top 3 in District"
        : "Organic Search",
      factors: [
        {
          name: "SuperAdmin Strategic Multiplier",
          weight: `${config.rankingMultiplier}x`,
          status: config.rankingMultiplier > 1.0 ? "Boosted" : "Neutral",
        },
        {
          name: "City Spotlight Pin",
          weight: config.isPinnedCity ? "+1000 pts" : "0 pts",
          status: config.isPinnedCity ? "Active" : "Standard",
        },
        {
          name: "Turnstile Check-In Completion",
          weight: turnstileRate,
          status: "Live",
        },
        {
          name: "Guest Rating Average",
          weight: `${avgRating} / 5.0`,
          status: Number(avgRating) >= 4.5 ? "Optimal" : "Monitor",
        },
      ],
      checklist: [
        { task: "Super Admin verification approved & listing active", completed: isApproved },
        { task: "Listing not paused for today", completed: !hotel?.is_paused_today },
        { task: "Property photos uploaded for search gallery", completed: hasPhotos },
        { task: "At least one verified guest review published", completed: reviews.length > 0 },
      ],
    };

    return NextResponse.json({
      success: true,
      data: visibilityReport,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
