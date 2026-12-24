import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { createServiceClient } from "@/lib/supabase/server";

const PatchRoomSchema = z.object({
  status: z.enum(["available", "occupied", "cleaning", "maintenance", "blocked"]).optional(),
  room_number: z.string().trim().min(1).optional(),
  floor: z.number().int().min(0).max(100).optional(),
  room_type_id: z.string().uuid().optional(),
  notes: z.string().max(500).nullable().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireHotelStaff();
    const { id } = await params;
    const rawBody = await request.json().catch(() => null);
    if (!rawBody) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = PatchRoomSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid room update payload", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const admin = createServiceClient();
    const { data: existingRoom, error: fetchErr } = await admin
      .from("rooms")
      .select("id, hotel_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existingRoom) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    await verifyHotelAccess(existingRoom.hotel_id, ctx);

    const updatePayload: Record<string, any> = {};
    if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;
    if (parsed.data.room_number !== undefined) updatePayload.room_number = parsed.data.room_number;
    if (parsed.data.floor !== undefined) updatePayload.floor = parsed.data.floor;
    if (parsed.data.room_type_id !== undefined) updatePayload.room_type_id = parsed.data.room_type_id;
    if (parsed.data.notes !== undefined) updatePayload.notes = parsed.data.notes;

    const { data: updatedRoom, error } = await admin
      .from("rooms")
      .update(updatePayload)
      .eq("id", id)
      .eq("hotel_id", existingRoom.hotel_id)
      .select("*, room_types(name)")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!updatedRoom) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      message: `Room status updated to ${parsed.data.status || "updated"}`,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireHotelStaff();
    const { id } = await params;
    const admin = createServiceClient();

    const { data: existingRoom, error: fetchErr } = await admin
      .from("rooms")
      .select("id, hotel_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existingRoom) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    await verifyHotelAccess(existingRoom.hotel_id, ctx);

    const { data: activeBookings } = await admin
      .from("bookings")
      .select("id, booking_ref, status")
      .eq("room_id", id)
      .in("status", ["CONFIRMED", "CHECKED_IN"])
      .limit(1);

    if (activeBookings && activeBookings.length > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete room with active guest reservation (Ref: ${activeBookings[0].booking_ref}). Please complete or reassign the booking first.`,
        },
        { status: 400 }
      );
    }

    const { error } = await admin
      .from("rooms")
      .delete()
      .eq("id", id)
      .eq("hotel_id", existingRoom.hotel_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      id,
      message: "Room successfully deleted from inventory.",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
