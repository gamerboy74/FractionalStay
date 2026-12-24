import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { requireUser, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { calculatePrice } from "@/lib/pricing";

const ExtendSchema = z.object({
  additional_hours: z.number().int().min(1).max(12),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const rawBody = await request.json().catch(() => null);
    const parsed = ExtendSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "additional_hours must be an integer between 1 and 12." },
        { status: 422 }
      );
    }

    const { additional_hours: additionalHours } = parsed.data;
    const admin = createServiceClient();

    const { data: booking, error: fetchErr } = await admin
      .from("bookings")
      .select("*, room_types(max_hours), hotels(organizations(commission_rate))")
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
        return NextResponse.json({ error: "Forbidden: You cannot modify this booking" }, { status: 403 });
      }
    }

    if (!["CONFIRMED", "CHECKED_IN"].includes(booking.status)) {
      return NextResponse.json(
        { error: `Cannot extend a ${booking.status.toLowerCase()} booking` },
        { status: 400 }
      );
    }

    const maxHours = Number((booking.room_types as any)?.max_hours ?? 24);
    const newDuration = Number(booking.duration_hours) + additionalHours;
    if (newDuration > maxHours) {
      return NextResponse.json(
        { error: `Total stay duration (${newDuration}h) cannot exceed the room's ${maxHours}h maximum.` },
        { status: 422 }
      );
    }

    const currentEnd = new Date(booking.check_out_at);
    const newEnd = new Date(currentEnd.getTime() + additionalHours * 60 * 60 * 1000);
    const bufferMs = 30 * 60 * 1000;
    const newEndWithBuffer = new Date(newEnd.getTime() + bufferMs);

    // Concurrency & 30-min UV buffer check against subsequent bookings on the same room
    if (booking.room_id) {
      const { data: conflicts, error: conflictErr } = await admin
        .from("bookings")
        .select("id")
        .eq("room_id", booking.room_id)
        .neq("id", id)
        .not("status", "in", "(CANCELLED,EXPIRED,NO_SHOW)")
        .lt("check_in_at", newEndWithBuffer.toISOString())
        .gt("check_out_at", currentEnd.toISOString());

      if (conflictErr) {
        return NextResponse.json({ error: conflictErr.message }, { status: 500 });
      }
      if (conflicts && conflicts.length > 0) {
        return NextResponse.json(
          { error: "Extension unavailable: room is reserved or in UV buffer immediately following your checkout." },
          { status: 409 }
        );
      }
    }

    const baseRate = Number(booking.base_hourly_rate);
    const addonTotal = Number(booking.addon_total ?? 0);
    const existingDiscount = Number(booking.discount_amount ?? 0);
    const orgCommission = Number((booking.hotels as any)?.organizations?.commission_rate);
    const commissionRate = !isNaN(orgCommission) && orgCommission >= 0 ? orgCommission : 0.10;

    const updatedPrice = calculatePrice({
      base_hourly_rate: baseRate,
      duration_hours: newDuration,
      addon_total: addonTotal,
      flat_discount_amount: existingDiscount,
      commission_rate: commissionRate,
    });
    const additionalCost = parseFloat((baseRate * additionalHours).toFixed(2));

    // Optimistic concurrency guard on check_out_at so concurrent /extend calls can't double-extend
    const { data: updated, error: updateErr } = await admin
      .from("bookings")
      .update({
        check_out_at: newEnd.toISOString(),
        duration_hours: newDuration,
        room_subtotal: updatedPrice.room_subtotal,
        platform_fee: updatedPrice.platform_fee,
        hotel_payout: updatedPrice.hotel_payout,
        total_amount: updatedPrice.total_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("check_out_at", booking.check_out_at)
      .in("status", ["CONFIRMED", "CHECKED_IN"])
      .select()
      .maybeSingle();

    if (updateErr) {
      if (updateErr.code === "23P01") {
        return NextResponse.json(
          { error: "Extension unavailable due to an overlapping reservation." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json(
        { error: "Booking was modified concurrently. Please refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      booking: updated,
      additional_hours: additionalHours,
      additional_cost: additionalCost,
      new_check_out_at: newEnd.toISOString(),
      message: `Stay extended by ${additionalHours} hour(s). Access valid until ${newEnd.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
