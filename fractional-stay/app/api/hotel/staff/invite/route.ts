import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { requireHotelOwner, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const InviteSchema = z.object({
  email: z.string().trim().email("A valid email address is required"),
  role: z.enum(["FRONT_DESK", "HOUSEKEEPING_LEAD", "PROPERTY_MANAGER", "SECURITY"]).default("FRONT_DESK"),
  hotel_id: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const { hotelId } = await getHotelPartnerContext();
    const rawBody = await request.json().catch(() => null);
    const parsed = InviteSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const targetHotelId = parsed.data.hotel_id || hotelId;
    if (!targetHotelId) {
      return NextResponse.json({ error: "No active hotel property found" }, { status: 400 });
    }

    await verifyHotelAccess(targetHotelId, ctx);

    const email = parsed.data.email.toLowerCase();
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const serviceClient = createServiceClient();
    const { data: invitation, error } = await serviceClient
      .from("staff_invitations")
      .insert({
        hotel_id: targetHotelId,
        email,
        role: "HOTEL_STAFF",
        token,
        expires_at: expiresAt,
      })
      .select("id, email, role, expires_at")
      .single();

    if (error || !invitation) {
      return NextResponse.json({ error: error?.message || "Failed to create invitation" }, { status: 500 });
    }

    const origin = request.nextUrl.origin;
    const inviteUrl = `${origin}/accept-invite?token=${token}&hotel=${encodeURIComponent(targetHotelId)}`;

    return NextResponse.json({
      success: true,
      message: `Invitation generated successfully for ${email}`,
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: parsed.data.role,
        expires_at: invitation.expires_at,
        invite_url: inviteUrl,
      },
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
