import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const PatchBookingSchema = z.object({
  booking_id: z.string().uuid("Valid booking_id is required"),
  status: z.enum(["CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED", "NO_SHOW"]),
});

/**
 * GET /api/hotel/bookings
 * Hotel Staff & Owner access to arrival board, QR pass lookup, and guest reservations
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const { searchParams } = new URL(request.url);
    const refParam = searchParams.get("ref")?.trim();
    const hotelIdParam = searchParams.get("hotel_id") || hotelId;
    const statusParam = searchParams.get("status");

    if (!hotelIdParam) {
      return NextResponse.json({ success: true, data: [] });
    }

    await verifyHotelAccess(hotelIdParam, ctx);
    const admin = createServiceClient();

    // 1. Ref-based QR Turnstile Scanner Lookup (strictly scoped to authorized hotel_id)
    if (refParam) {
      const sanitizedRef = refParam.replace(/[%_]/g, "").toUpperCase();
      const { data: b, error: refErr } = await admin
        .from("bookings")
        .select(`
          *,
          hotels(id, name, address, city, images),
          room_types(name, images),
          rooms(room_number, floor),
          profiles!customer_id(full_name, phone)
        `)
        .eq("hotel_id", hotelIdParam)
        .eq("booking_ref", sanitizedRef)
        .maybeSingle();

      if (refErr) {
        return NextResponse.json({ error: refErr.message }, { status: 500 });
      }
      if (!b) {
        return NextResponse.json({ success: false, error: "Booking not found for this property" }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        data: {
          ...b,
          hotel: b.hotels ?? null,
          room_type: b.room_types ?? null,
          room: b.rooms ?? null,
          customer_name: b.profiles?.full_name ?? "Guest",
        },
      });
    }

    const fromParam  = searchParams.get("from");
    const toParam    = searchParams.get("to");
    const limitParam = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));
    const pageParam  = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const offset     = (pageParam - 1) * limitParam;

    let query = admin
      .from("bookings")
      .select(`
        id, booking_ref, status, total_amount, check_in_at, check_out_at, duration_hours, guests_count, created_at, room_id,
        hotels(name, city),
        room_types(name),
        rooms(room_number, floor),
        profiles!customer_id(full_name, phone)
      `)
      .eq("hotel_id", hotelIdParam)
      .order("check_in_at", { ascending: false })
      .range(offset, offset + limitParam - 1);

    if (statusParam && statusParam !== "all") query = query.eq("status", statusParam);
    if (fromParam) query = query.gte("check_in_at", `${fromParam}T00:00:00Z`);
    if (toParam)   query = query.lt("check_in_at",  `${toParam}T00:00:00Z`);

    const { data: bookings, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: bookings ?? [] });
  } catch (err) {
    return handleAuthError(err);
  }
}

/**
 * PATCH /api/hotel/bookings
 * Update booking status and automate room PMS turnover
 */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const rawBody = await request.json().catch(() => null);
    const parsed = PatchBookingSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { booking_id, status } = parsed.data;
    const admin = createServiceClient();

    const { data: existing, error: fetchErr } = await admin
      .from("bookings")
      .select("id, hotel_id, room_id, status")
      .eq("id", booking_id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    await verifyHotelAccess(existing.hotel_id, ctx);

    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      status,
      updated_at: nowIso,
    };

    if (status === "CHECKED_IN")  updatePayload.checked_in_at  = nowIso;
    if (status === "COMPLETED")   updatePayload.checked_out_at = nowIso;
    if (status === "CANCELLED")   updatePayload.cancelled_at   = nowIso;

    const { data: booking, error: updateErr } = await admin
      .from("bookings")
      .update(updatePayload)
      .eq("id", booking_id)
      .eq("hotel_id", existing.hotel_id)
      .select("id, room_id, status")
      .single();

    if (updateErr || !booking) {
      return NextResponse.json({ error: updateErr?.message || "Failed to update booking" }, { status: 500 });
    }

    // PMS Room Turnover Synchronization (avoid clearing room if another guest is actively checked in)
    if (booking.room_id) {
      let roomStatus: "available" | "occupied" | "cleaning" | null = null;
      if (status === "CHECKED_IN") roomStatus = "occupied";
      else if (status === "COMPLETED") roomStatus = "cleaning";
      else if (status === "CANCELLED" || status === "NO_SHOW") {
        const { count } = await admin
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .eq("room_id", booking.room_id)
          .eq("status", "CHECKED_IN")
          .neq("id", booking.id);
        if ((count ?? 0) === 0) roomStatus = "available";
      }

      if (roomStatus) {
        await admin
          .from("rooms")
          .update({ status: roomStatus })
          .eq("id", booking.room_id)
          .eq("hotel_id", existing.hotel_id);
      }
    }

    return NextResponse.json({ success: true, booking });
  } catch (err) {
    return handleAuthError(err);
  }
}
