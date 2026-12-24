import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";
import { z } from "zod";

const BookingActionSchema = z.object({
  bookingId: z.string(),
  action: z.enum(["CANCEL", "CHECK_IN", "COMPLETE", "NO_SHOW", "STATUS_OVERRIDE"]),
  newStatus: z.enum(["PENDING", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  reason: z.string().optional(),
  refundAmount: z.number().optional(),
});

/**
 * GET /api/admin/bookings
 * Fetch all platform bookings with hotel and customer details
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();
    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status");
    const query = searchParams.get("q")?.toLowerCase().trim();

    let dbQuery = admin
      .from("bookings")
      .select(`
        id, booking_ref, check_in_at, check_out_at, duration_hours, status,
        total_amount, platform_fee, hotel_payout, payment_method, payment_intent_id,
        cancelled_at, cancellation_reason, refund_amount, refund_id,
        created_at,
        hotels(id, name, city),
        room_types(id, name),
        profiles!customer_id(id, full_name, phone)
      `)
      .order("created_at", { ascending: false })
      .limit(100);

    if (status && status !== "ALL") {
      dbQuery = dbQuery.eq("status", status);
    }

    const { data: bookings, error } = await dbQuery;

    if (error) {
      console.warn("[api/admin/bookings GET] DB error:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let items = (bookings ?? []).map((b: any) => ({
      id: b.id,
      booking_ref: b.booking_ref,
      hotel_id: b.hotels?.id,
      hotel_name: b.hotels?.name || "Verified Stay",
      hotel_city: b.hotels?.city || "India",
      room_type_name: b.room_types?.name || "Hourly Room",
      customer_id: b.profiles?.id,
      customer_name: b.profiles?.full_name || "Guest",
      customer_phone: b.profiles?.phone || "-",
      check_in_at: b.check_in_at,
      check_out_at: b.check_out_at,
      duration_hours: Number(b.duration_hours),
      status: b.status,
      total_amount: Number(b.total_amount),
      platform_fee: Number(b.platform_fee),
      hotel_payout: Number(b.hotel_payout),
      payment_method: b.payment_method || "Online (UPI / Card)",
      payment_intent_id: b.payment_intent_id,
      cancelled_at: b.cancelled_at,
      cancellation_reason: b.cancellation_reason,
      refund_amount: b.refund_amount,
      created_at: b.created_at,
    }));

    if (query) {
      items = items.filter(
        (b: any) =>
          b.booking_ref.toLowerCase().includes(query) ||
          b.hotel_name.toLowerCase().includes(query) ||
          b.customer_name.toLowerCase().includes(query) ||
          b.hotel_city.toLowerCase().includes(query) ||
          b.customer_phone.includes(query)
      );
    }

    return NextResponse.json({ success: true, data: items });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/bookings GET] Exception:", err);
    return NextResponse.json({ error: "Failed to fetch bookings" }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/bookings
 * SuperAdmin booking dispute resolution and status overrides (US-A03)
 */
export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();
    const body = await request.json().catch(() => null);

    const parsed = BookingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
    }

    const { bookingId, action, newStatus, reason, refundAmount } = parsed.data;

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (action === "CANCEL") {
      updatePayload.status = "CANCELLED";
      updatePayload.cancelled_at = new Date().toISOString();
      updatePayload.cancellation_reason = reason || "Cancelled by Super Admin dispute resolution";
      if (refundAmount !== undefined) {
        updatePayload.refund_amount = refundAmount;
        updatePayload.refund_id = `re_adm_${Date.now()}`;
      }
    } else if (action === "CHECK_IN") {
      updatePayload.status = "CHECKED_IN";
      updatePayload.checked_in_at = new Date().toISOString();
    } else if (action === "COMPLETE") {
      updatePayload.status = "COMPLETED";
      updatePayload.checked_out_at = new Date().toISOString();
    } else if (action === "NO_SHOW") {
      updatePayload.status = "NO_SHOW";
    } else if (action === "STATUS_OVERRIDE" && newStatus) {
      updatePayload.status = newStatus;
    }

    const { data: updatedBooking, error } = await admin
      .from("bookings")
      .update(updatePayload)
      .eq("id", bookingId)
      .select()
      .maybeSingle();

    if (error) {
      console.warn("[api/admin/bookings PATCH] DB error:", error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!updatedBooking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      booking: updatedBooking,
      message: `Booking successfully updated to ${updatePayload.status}`,
    });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/bookings PATCH] Exception:", err);
    return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
  }
}
