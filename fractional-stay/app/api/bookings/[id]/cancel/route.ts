import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { requireUser, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";

const CancelSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const rawBody = await request.json().catch(() => ({}));
    const parsed = CancelSchema.safeParse(rawBody);
    const reason = (parsed.success && parsed.data.reason) || "Customer requested hourly cancellation";

    const admin = createServiceClient();

    const { data: booking, error: fetchErr } = await admin
      .from("bookings")
      .select("*, hotels(cancellation_policy)")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (booking.customer_id !== ctx.user.id) {
      if (["SUPER_ADMIN", "HOTEL_OWNER", "HOTEL_STAFF"].includes(ctx.role)) {
        await verifyHotelAccess(booking.hotel_id, ctx);
      } else {
        return NextResponse.json({ error: "Forbidden: You cannot cancel this booking" }, { status: 403 });
      }
    }

    if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
      return NextResponse.json(
        { error: `Cannot cancel a booking that is already ${booking.status.toLowerCase()}.` },
        { status: 409 }
      );
    }

    // Calculate refund strictly from the hotel's cancellation_policy
    const policy = (booking.hotels as any)?.cancellation_policy || "1_hour";
    const checkInTime = new Date(booking.check_in_at).getTime();
    const hoursUntilCheckIn = (checkInTime - Date.now()) / (1000 * 60 * 60);

    let refundRate = 0;
    if (policy === "no_refund") {
      refundRate = 0;
    } else if (policy === "2_hours") {
      refundRate = hoursUntilCheckIn >= 2 ? 1.0 : hoursUntilCheckIn > 0 ? 0.5 : 0;
    } else {
      // "1_hour"
      refundRate = hoursUntilCheckIn >= 1 ? 1.0 : hoursUntilCheckIn > 0 ? 0.5 : 0;
    }

    const totalPaid = booking.paid_at ? Number(booking.total_amount) : 0;
    const refundAmount = parseFloat((totalPaid * refundRate).toFixed(2));
    const refundId = refundAmount > 0
      ? `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
      : null;
    const cancelledAt = new Date().toISOString();

    // Atomic conditional update to prevent double-refund races
    const { data: updatedBooking, error: updateErr } = await admin
      .from("bookings")
      .update({
        status: "CANCELLED",
        cancelled_at: cancelledAt,
        cancellation_reason: reason,
        refund_amount: refundAmount,
        refund_id: refundId,
        updated_at: cancelledAt,
      })
      .eq("id", id)
      .in("status", ["PENDING", "CONFIRMED"])
      .select()
      .maybeSingle();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
    if (!updatedBooking) {
      return NextResponse.json(
        { error: "Booking status changed concurrently and could not be cancelled." },
        { status: 409 }
      );
    }

    if (booking.room_id) {
      const { count } = await admin
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("room_id", booking.room_id)
        .eq("status", "CHECKED_IN")
        .neq("id", id);

      if ((count ?? 0) === 0) {
        await admin
          .from("rooms")
          .update({ status: "available" })
          .eq("id", booking.room_id);
      }
    }

    return NextResponse.json({
      success: true,
      booking: updatedBooking,
      refund_amount: refundAmount,
      refund_id: refundId,
      message:
        refundAmount > 0
          ? `Booking cancelled. ₹${refundAmount} refund initiated to your original payment method.`
          : "Booking cancelled. No refund applies under the property's cancellation policy.",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
