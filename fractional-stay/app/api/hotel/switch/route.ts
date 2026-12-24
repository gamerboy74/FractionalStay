import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";

const SwitchSchema = z.object({
  hotel_id: z.string().uuid().optional(),
  hotelId: z.string().uuid().optional(),
}).refine((d) => Boolean(d.hotel_id || d.hotelId), {
  message: "hotel_id or hotelId is required",
});

/**
 * POST /api/hotel/switch
 * Switches the active property for the current authenticated host/staff session.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const rawBody = await request.json().catch(() => null);
    const parsed = SwitchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid hotel_id UUID is required", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const hotelId = (parsed.data.hotel_id || parsed.data.hotelId)!;
    await verifyHotelAccess(hotelId, ctx);

    const cookieStore = await cookies();
    cookieStore.set("fs_active_hotel_id", hotelId, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({ success: true, activeHotelId: hotelId });
  } catch (err) {
    return handleAuthError(err);
  }
}
