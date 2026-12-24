import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, handleAuthError } from "@/lib/auth/guards";
import { createAtomicBooking } from "@/lib/bookings/create-booking";

const CreateClientBookingSchema = z.object({
  room_type_id: z.string().uuid(),
  hotel_id: z.string().uuid(),
  check_in_at: z.string().min(1),
  check_out_at: z.string().min(1),
  duration_hours: z.number().min(1).max(24),
  guests_count: z.number().int().min(1).max(20).default(1),
  payment_method: z.string().optional().default("upi"),
  addon_ids: z.array(z.string().uuid()).optional().default([]),
  promo_code: z.string().max(40).optional().nullable(),
  notes: z.string().max(1000).optional().default(""),
});

/**
 * GET /api/client/bookings
 * Returns authenticated user's personal booking history
 */
export async function GET() {
  try {
    const { supabase, user } = await requireUser();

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

    return NextResponse.json({ success: true, data: formatted });
  } catch (err) {
    return handleAuthError(err);
  }
}

/**
 * POST /api/client/bookings
 * Creates a new atomic booking for the authenticated client
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireUser();
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = CreateClientBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const result = await createAtomicBooking({
      userId: ctx.user.id,
      ...parsed.data,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      { success: true, booking: result.booking, price: result.price },
      { status: 201 }
    );
  } catch (err) {
    return handleAuthError(err);
  }
}
