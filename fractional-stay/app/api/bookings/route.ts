import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { createAtomicBooking } from "@/lib/bookings/create-booking";
import { requireUser, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { z } from "zod";

const CreateBookingSchema = z.object({
  hotel_id: z.string().uuid("Invalid hotel ID"),
  room_type_id: z.string().uuid("Invalid room type ID"),
  check_in_at: z.string().min(1),
  check_out_at: z.string().min(1),
  duration_hours: z.number().min(1).max(24),
  guests_count: z.number().int().min(1).max(20).default(1),
  payment_method: z.string().optional().default("upi"),
  addon_ids: z.array(z.string().uuid()).optional().default([]),
  promo_code: z.string().max(40).optional().nullable(),
  notes: z.string().max(1000).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireUser();
    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = CreateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
    }

    const result = await createAtomicBooking({
      userId: ctx.user.id,
      ...parsed.data,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      { booking: result.booking, price: result.price },
      { status: 201 }
    );
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const refParam = searchParams.get("ref")?.trim();

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (refParam) {
      const ctx = await requireUser();
      const sanitizedRef = refParam.replace(/[%_]/g, "").toUpperCase();
      const admin = createServiceClient();

      const { data: b, error } = await admin
        .from("bookings")
        .select(`
          *,
          hotels(id, name, address, city, images),
          room_types(name, images),
          rooms(room_number, floor),
          profiles!customer_id(full_name, phone)
        `)
        .eq("booking_ref", sanitizedRef)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (!b) {
        return NextResponse.json({ error: "Booking reference not found" }, { status: 404 });
      }

      if (b.customer_id !== ctx.user.id) {
        await verifyHotelAccess(b.hotel_id, ctx);
      }

      return NextResponse.json({
        data: {
          ...b,
          hotel: b.hotels,
          room_type: b.room_types,
          room: b.rooms,
          customer_name: b.profiles?.full_name ?? "Verified Guest",
        },
      });
    }

    if (!user) {
      return NextResponse.json({ data: [] });
    }

    const { data, error } = await supabase
      .from("bookings")
      .select(`
        *,
        hotels(id, name, address, city, images),
        room_types(name, images),
        rooms(room_number, floor)
      `)
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const formatted = (data ?? []).map((b: any) => ({
      ...b,
      hotel: b.hotels,
      room_type: b.room_types,
      room: b.rooms,
    }));

    return NextResponse.json({ data: formatted });
  } catch (err) {
    return handleAuthError(err);
  }
}
