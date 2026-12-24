import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";

const AvailabilityQuerySchema = z.object({
  room_type_id: z.string().uuid("Invalid room_type_id UUID"),
  check_in_at: z.string().min(1),
  check_out_at: z.string().min(1),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = AvailabilityQuerySchema.safeParse({
    room_type_id: searchParams.get("room_type_id") ?? "",
    check_in_at: searchParams.get("check_in_at") ?? "",
    check_out_at: searchParams.get("check_out_at") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { room_type_id, check_in_at, check_out_at } = parsed.data;
  const checkInDate = new Date(check_in_at);
  const checkOutDate = new Date(check_out_at);
  if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
    return NextResponse.json(
      { error: "check_out_at must be a valid ISO timestamp after check_in_at" },
      { status: 400 }
    );
  }

  try {
    const admin = createServiceClient();

    const { data: roomType, error: rtErr } = await admin
      .from("room_types")
      .select("id, is_active, hotels(is_active, approved_at, verification_status, is_paused_today)")
      .eq("id", room_type_id)
      .maybeSingle();

    if (rtErr) {
      return NextResponse.json({ error: rtErr.message }, { status: 500 });
    }
    const hotel = (roomType as any)?.hotels;
    if (!roomType || !roomType.is_active || !hotel?.is_active || !hotel?.approved_at || hotel?.is_paused_today) {
      return NextResponse.json({
        available: false,
        count: 0,
        message: hotel?.is_paused_today
          ? "This property has paused bookings for today."
          : "This room category is not currently accepting bookings.",
      });
    }

    const { data: rooms, error: roomsErr } = await admin
      .from("rooms")
      .select("id")
      .eq("room_type_id", room_type_id)
      .eq("status", "available");

    if (roomsErr) {
      return NextResponse.json({ error: roomsErr.message }, { status: 500 });
    }

    if (!rooms || rooms.length === 0) {
      return NextResponse.json({
        available: false,
        count: 0,
        message: "No available inventory for this room category.",
      });
    }

    const roomIds = rooms.map((r) => r.id);
    const bufferMs = 30 * 60 * 1000;
    const bufferedCheckIn = new Date(checkInDate.getTime() - bufferMs).toISOString();
    const bufferedCheckOut = new Date(checkOutDate.getTime() + bufferMs).toISOString();

    const { data: conflicts, error: conflictErr } = await admin
      .from("bookings")
      .select("room_id")
      .in("room_id", roomIds)
      .not("status", "in", "(CANCELLED,EXPIRED,NO_SHOW)")
      .lt("check_in_at", bufferedCheckOut)
      .gt("check_out_at", bufferedCheckIn);

    if (conflictErr) {
      return NextResponse.json({ error: conflictErr.message }, { status: 500 });
    }

    const bookedIds = new Set((conflicts ?? []).map((b: any) => b.room_id));
    const availableRooms = rooms.filter((r) => !bookedIds.has(r.id));

    return NextResponse.json({
      available: availableRooms.length > 0,
      count: availableRooms.length,
      available_room_ids: availableRooms.map((r) => r.id),
    });
  } catch (err: any) {
    console.error("[api/availability] Exception:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
