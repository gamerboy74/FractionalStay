import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";
import { z } from "zod";

const RejectOrRequestChangesSchema = z.object({
  action: z.enum(["REJECT", "CHANGES_REQUESTED"]),
  notes: z.string().max(2000).optional(),
});

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    await requireAdmin();
    const { hotelId } = await params;
    const admin = createServiceClient();

    const { data, error } = await admin
      .from("hotels")
      .update({
        is_active: true,
        approved_at: new Date().toISOString(),
        verification_status: "APPROVED",
        admin_notes: null,
      })
      .eq("id", hotelId)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      hotelId,
      is_active: true,
      verification_status: "APPROVED",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    await requireAdmin();
    const { hotelId } = await params;
    const rawBody = await request.json().catch(() => null);
    const parsed = RejectOrRequestChangesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { action, notes } = parsed.data;
    const newStatus = action === "REJECT" ? "REJECTED" : "CHANGES_REQUESTED";
    const resolvedNotes =
      notes?.trim() ||
      (action === "REJECT"
        ? "Property rejected by Super Admin."
        : "Revisions requested before approval.");

    const admin = createServiceClient();
    const { data, error } = await admin
      .from("hotels")
      .update({
        is_active: false,
        verification_status: newStatus,
        admin_notes: resolvedNotes,
      })
      .eq("id", hotelId)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      hotelId,
      verification_status: newStatus,
      admin_notes: resolvedNotes,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    await requireAdmin();
    const { hotelId } = await params;
    const admin = createServiceClient();

    const { data, error } = await admin
      .from("hotels")
      .update({
        is_active: false,
        verification_status: "SUSPENDED",
      })
      .eq("id", hotelId)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      hotelId,
      is_active: false,
      verification_status: "SUSPENDED",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
