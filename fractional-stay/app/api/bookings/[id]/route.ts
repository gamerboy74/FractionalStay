import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { requireUser, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { z } from "zod";

const UpdateSchema = z.object({
  status: z.enum(["CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED"]),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid status" }, { status: 422 });

    const admin = createServiceClient();

    const { data: booking, error: fetchErr } = await admin
      .from("bookings")
      .select("id, hotel_id, room_id, customer_id, status")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const isPartnerOrAdmin = ["SUPER_ADMIN", "HOTEL_OWNER", "HOTEL_STAFF"].includes(ctx.role);
    if (isPartnerOrAdmin) {
      if (booking.customer_id !== ctx.user.id || parsed.data.status !== "CANCELLED") {
        await verifyHotelAccess(booking.hotel_id, ctx);
      }
    } else {
      if (booking.customer_id !== ctx.user.id) {
        return NextResponse.json({ error: "Forbidden: You cannot modify this booking" }, { status: 403 });
      }
      if (parsed.data.status !== "CANCELLED") {
        return NextResponse.json(
          { error: "Forbidden: Guests may only cancel their own bookings" },
          { status: 403 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      status: parsed.data.status,
      updated_at: nowIso,
    };

    if (parsed.data.status === "CHECKED_IN")  updatePayload.checked_in_at  = nowIso;
    if (parsed.data.status === "COMPLETED")   updatePayload.checked_out_at = nowIso;
    if (parsed.data.status === "CANCELLED")   updatePayload.cancelled_at   = nowIso;

    const { data: updatedBooking, error: updateErr } = await admin
      .from("bookings")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    if (booking.room_id) {
      let nextRoomStatus: "available" | "occupied" | "cleaning" | null = null;
      if (parsed.data.status === "CHECKED_IN") nextRoomStatus = "occupied";
      else if (parsed.data.status === "COMPLETED") nextRoomStatus = "cleaning";
      else if (parsed.data.status === "CANCELLED") {
        const { count } = await admin
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .eq("room_id", booking.room_id)
          .eq("status", "CHECKED_IN")
          .neq("id", booking.id);
        if ((count ?? 0) === 0) nextRoomStatus = "available";
      }

      if (nextRoomStatus) {
        await admin
          .from("rooms")
          .update({ status: nextRoomStatus })
          .eq("id", booking.room_id);
      }
    }

    return NextResponse.json({
      success: true,
      booking: updatedBooking,
      status: parsed.data.status,
      updated_at: updatePayload.updated_at,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const admin = createServiceClient();

    const { data, error } = await admin
      .from("bookings")
      .select("*, hotels(name, address, city, images), room_types(name, images), rooms(room_number, floor)")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (data.customer_id !== ctx.user.id) {
      if (["SUPER_ADMIN", "HOTEL_OWNER", "HOTEL_STAFF"].includes(ctx.role)) {
        await verifyHotelAccess(data.hotel_id, ctx);
      } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json({ data });
  } catch (err) {
    return handleAuthError(err);
  }
}
