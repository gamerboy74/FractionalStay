import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const AddRoomSchema = z.object({
  room_number: z.string().trim().min(1, "Room number is required"),
  floor: z.number().int().min(0).max(100).default(1),
  room_type_id: z.string().uuid("Room type UUID is required"),
  status: z.enum(["available", "occupied", "cleaning", "maintenance", "blocked"]).default("available"),
  hotel_id: z.string().uuid().optional(),
});

const UpdateRateSchema = z.object({
  room_type_id: z.string().uuid(),
  base_hourly_rate: z.number().positive("Base hourly rate must be positive"),
  name: z.string().trim().min(1).optional(),
  capacity: z.number().int().positive().optional(),
  min_hours: z.number().int().positive().optional(),
  max_hours: z.number().int().positive().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const targetHotelId = new URL(request.url).searchParams.get("hotel_id") || hotelId;

    if (!targetHotelId) {
      return NextResponse.json({ success: true, data: [], roomTypes: [] });
    }

    await verifyHotelAccess(targetHotelId, ctx);
    const admin = createServiceClient();

    const [roomsRes, roomTypesRes] = await Promise.all([
      admin
        .from("rooms")
        .select("id, room_number, floor, status, room_type_id, hotel_id, room_types(name)")
        .eq("hotel_id", targetHotelId)
        .order("floor", { ascending: true })
        .order("room_number", { ascending: true }),
      admin
        .from("room_types")
        .select("id, name, capacity, base_hourly_rate, min_hours, max_hours, is_active")
        .eq("hotel_id", targetHotelId)
        .eq("is_active", true),
    ]);

    if (roomsRes.error) {
      return NextResponse.json({ error: roomsRes.error.message }, { status: 500 });
    }

    const rooms = (roomsRes.data || []).map((r: any) => ({
      id: r.id,
      room_number: r.room_number,
      floor: r.floor ?? 1,
      room_type_id: r.room_type_id,
      room_type_name: r.room_types?.name ?? "Room",
      status: r.status,
      hotel_id: r.hotel_id,
    }));

    const roomTypes = (roomTypesRes.data || []).map((rt: any) => ({
      id: rt.id,
      name: rt.name,
      capacity: rt.capacity,
      base_hourly_rate: Number(rt.base_hourly_rate),
      min_hours: rt.min_hours,
      max_hours: rt.max_hours,
      total_rooms: rooms.filter((r) => r.room_type_id === rt.id).length,
    }));

    return NextResponse.json({
      success: true,
      data: rooms,
      roomTypes,
      hotel_id: targetHotelId,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const rawBody = await request.json().catch(() => null);
    if (!rawBody) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = AddRoomSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { hotelId } = await getHotelPartnerContext();
    const targetHotelId = parsed.data.hotel_id || hotelId;
    if (!targetHotelId) {
      return NextResponse.json({ error: "Hotel context not resolved" }, { status: 400 });
    }

    await verifyHotelAccess(targetHotelId, ctx);
    const admin = createServiceClient();

    // Ensure room_type_id belongs to targetHotelId
    const { data: roomType } = await admin
      .from("room_types")
      .select("id")
      .eq("id", parsed.data.room_type_id)
      .eq("hotel_id", targetHotelId)
      .maybeSingle();

    if (!roomType) {
      return NextResponse.json({ error: "Room type does not belong to this property." }, { status: 400 });
    }

    const { data: existing } = await admin
      .from("rooms")
      .select("id")
      .eq("hotel_id", targetHotelId)
      .eq("room_number", parsed.data.room_number)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Room number ${parsed.data.room_number} already exists in this property.` },
        { status: 409 }
      );
    }

    const { data: newRoom, error } = await admin
      .from("rooms")
      .insert({
        hotel_id: targetHotelId,
        room_type_id: parsed.data.room_type_id,
        room_number: parsed.data.room_number,
        floor: parsed.data.floor,
        status: parsed.data.status,
      })
      .select("*, room_types(name)")
      .single();

    if (error || !newRoom) {
      return NextResponse.json({ error: error?.message || "Failed to create room in database" }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        room: {
          id: newRoom.id,
          room_number: newRoom.room_number,
          floor: newRoom.floor,
          room_type_id: newRoom.room_type_id,
          room_type_name: newRoom.room_types?.name || "Room",
          status: newRoom.status,
          hotel_id: newRoom.hotel_id,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const rawBody = await request.json().catch(() => null);
    if (!rawBody) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = UpdateRateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const admin = createServiceClient();
    const { data: existingType } = await admin
      .from("room_types")
      .select("id, hotel_id")
      .eq("id", parsed.data.room_type_id)
      .maybeSingle();

    if (!existingType) {
      return NextResponse.json({ error: "Room type not found" }, { status: 404 });
    }

    await verifyHotelAccess(existingType.hotel_id, ctx);

    const updatePayload: Record<string, any> = {
      base_hourly_rate: parsed.data.base_hourly_rate,
    };
    if (parsed.data.name) updatePayload.name = parsed.data.name;
    if (parsed.data.capacity) updatePayload.capacity = parsed.data.capacity;
    if (parsed.data.min_hours) updatePayload.min_hours = parsed.data.min_hours;
    if (parsed.data.max_hours) updatePayload.max_hours = parsed.data.max_hours;

    const { data: updatedType, error } = await admin
      .from("room_types")
      .update(updatePayload)
      .eq("id", parsed.data.room_type_id)
      .eq("hotel_id", existingType.hotel_id)
      .select()
      .single();

    if (error || !updatedType) {
      return NextResponse.json({ error: error?.message || "Failed to update room type pricing" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      roomType: updatedType,
      message: "Room pricing & configuration updated successfully!",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
