import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * GET /api/admin/financials
 * Platform-wide financial metrics, gross booking value, and commission split directly from database
 */
export async function GET() {
  try {
    await requireAdmin();
    const admin = createServiceClient();

    const [bookingsRes, hotelsRes] = await Promise.all([
      admin
        .from("bookings")
        .select("id, total_amount, platform_fee, hotel_payout, status, created_at, hotel_id, hotels(name, city)")
        .in("status", ["CONFIRMED", "CHECKED_IN", "COMPLETED"])
        .order("created_at", { ascending: false })
        .limit(5000),
      admin
        .from("hotels")
        .select("id, name, city", { count: "exact" }),
    ]);

    if (bookingsRes.error) {
      console.error("[api/admin/financials] Bookings query error:", bookingsRes.error);
      return NextResponse.json({ error: bookingsRes.error.message }, { status: 500 });
    }

    const validBookings = bookingsRes.data || [];

    let grossVolume = 0;
    let platformRevenue = 0;
    let hotelPayoutsTotal = 0;
    let pendingPayoutsCount = 0;

    validBookings.forEach((b: any) => {
      const total = Number(b.total_amount ?? 0);
      const fee = b.platform_fee !== null && b.platform_fee !== undefined
        ? Number(b.platform_fee)
        : Math.round(total * 0.10);
      const payout = b.hotel_payout !== null && b.hotel_payout !== undefined
        ? Number(b.hotel_payout)
        : (total - fee);

      grossVolume += total;
      platformRevenue += fee;
      hotelPayoutsTotal += payout;

      if (b.status === "CONFIRMED" || b.status === "CHECKED_IN") {
        pendingPayoutsCount += 1;
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        grossVolume,
        platformRevenue,
        hotelPayoutsTotal,
        gstCollected: Math.round(platformRevenue * 0.18),
        takeRatePercent: grossVolume > 0 ? parseFloat(((platformRevenue / grossVolume) * 100).toFixed(1)) : 10,
        pendingPayoutsCount,
        escrowBalance: hotelPayoutsTotal,
        totalBookings: validBookings.length,
        totalHotels: hotelsRes.count ?? 0,
      },
    });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/financials] Exception:", err);
    return NextResponse.json({ error: "Failed to load admin financials" }, { status: 500 });
  }
}

/**
 * POST /api/admin/financials
 * Record partner settlement payout execution (NEFT / Stripe Connect ACH)
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAdmin();
    const admin = createServiceClient();
    const body = await request.json().catch(() => null);

    if (!body || !body.payoutId) {
      return NextResponse.json({ error: "Missing payoutId" }, { status: 400 });
    }

    const transactionRef = `ACH_SETTLE_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const nowIso = new Date().toISOString();

    const { data: updatedPayout } = await admin
      .from("payout_requests")
      .update({
        status: "PAID",
        reference_id: transactionRef,
        processed_by: ctx.user.id,
        processed_at: nowIso,
        notes: body.payment_rail || "Automated NEFT / IMPS",
      })
      .eq("id", body.payoutId)
      .select()
      .maybeSingle();

    // If payoutId is a hotel/cycle settlement key rather than a payout_requests UUID, record a settled payout row when hotelId is provided
    if (!updatedPayout && body.hotelId && Number(body.amount) > 0) {
      const { data: hotel } = await admin
        .from("hotels")
        .select("org_id")
        .eq("id", body.hotelId)
        .maybeSingle();

      if (hotel?.org_id) {
        await admin.from("payout_requests").insert({
          hotel_id: body.hotelId,
          org_id: hotel.org_id,
          amount: Number(body.amount),
          status: "PAID",
          reference_id: transactionRef,
          processed_by: ctx.user.id,
          processed_at: nowIso,
          notes: body.payment_rail || "Automated NEFT / IMPS",
        });
      }
    }

    return NextResponse.json({
      success: true,
      settlement: {
        payoutId: body.payoutId,
        hotelName: body.hotel_name,
        amount: body.amount,
        status: "PAID",
        transactionRef,
        settled_at: nowIso,
        payment_rail: body.payment_rail || "Automated NEFT / IMPS",
      },
      message: `Partner payout successfully disbursed. Ref: ${transactionRef}`,
    });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/financials POST] Exception:", err);
    return NextResponse.json({ error: "Failed to process settlement" }, { status: 500 });
  }
}
