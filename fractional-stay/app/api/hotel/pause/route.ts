import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const PauseSchema = z.object({
  hotel_id: z.string().uuid().optional(),
  hotelId: z.string().uuid().optional(),
  is_paused: z.boolean().default(false),
  reason: z.string().trim().max(200).optional(),
  paused_until: z.string().datetime().nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const targetHotelId = request.nextUrl.searchParams.get("hotel_id") || hotelId;

    if (!targetHotelId) {
      return NextResponse.json({ error: "hotel_id is required" }, { status: 400 });
    }

    await verifyHotelAccess(targetHotelId, ctx);

    const admin = createServiceClient();
    const { data: hotel, error } = await admin
      .from("hotels")
      .select("id, name, is_paused_today, pause_reason, paused_until, is_active, verification_status")
      .eq("id", targetHotelId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!hotel) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      hotelId: targetHotelId,
      is_paused_today: hotel.is_paused_today ?? false,
      pause_reason: hotel.pause_reason ?? null,
      paused_until: hotel.paused_until ?? null,
      is_active: hotel.is_active ?? false,
      verification_status: hotel.verification_status ?? "PENDING_VERIFICATION",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const rawBody = await request.json().catch(() => null);
    const parsed = PauseSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid pause request", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { hotel_id, hotelId: bodyHotelId, is_paused, reason = "PERSONAL_USE", paused_until = null } = parsed.data;
    const targetHotelId = hotel_id || bodyHotelId || hotelId;

    if (!targetHotelId) {
      return NextResponse.json({ error: "hotel_id is required" }, { status: 400 });
    }

    await verifyHotelAccess(targetHotelId, ctx);

    let effectivePausedUntil = paused_until;
    if (is_paused && !effectivePausedUntil) {
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      effectivePausedUntil = endOfDay.toISOString();
    }

    const admin = createServiceClient();
    const { data, error } = await admin
      .from("hotels")
      .update({
        is_paused_today: is_paused,
        pause_reason: is_paused ? reason : null,
        paused_until: is_paused ? effectivePausedUntil : null,
      })
      .eq("id", targetHotelId)
      .select("id, is_paused_today, pause_reason, paused_until")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      hotelId: targetHotelId,
      is_paused_today: data.is_paused_today,
      pause_reason: data.pause_reason,
      paused_until: data.paused_until,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
