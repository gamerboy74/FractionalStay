import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { requireHotelOwner, handleAuthError } from "@/lib/auth/guards";

const OnboardingOrgSchema = z.object({
  org_name: z.string().trim().min(2, "Organization / Host business name is required"),
  gstin: z.string().trim().max(30).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
});

/**
 * POST /api/hotel/onboarding/org
 * Creates or updates the organization record for the authenticated hotel owner.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const rawBody = await request.json().catch(() => null);
    const parsed = OnboardingOrgSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { org_name, gstin, phone } = parsed.data;
    const ownerId = ctx.user.id;
    const admin = createServiceClient();

    if (phone) {
      await admin
        .from("profiles")
        .update({ phone, updated_at: new Date().toISOString() })
        .eq("id", ownerId);
    }

    const { data: existing, error: existingErr } = await admin
      .from("organizations")
      .select("id")
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (existingErr) {
      return NextResponse.json({ error: existingErr.message }, { status: 500 });
    }

    if (existing) {
      const updateOrg: Record<string, any> = { name: org_name };
      if (gstin !== undefined) updateOrg.gstin = gstin || null;

      const { error: updateErr } = await admin
        .from("organizations")
        .update(updateOrg)
        .eq("id", existing.id)
        .eq("owner_id", ownerId);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, orgId: existing.id, alreadyExists: true });
    }

    const { data: org, error } = await admin
      .from("organizations")
      .insert({
        owner_id: ownerId,
        name: org_name,
        gstin: gstin || null,
        commission_rate: 0.10,
      })
      .select("id")
      .single();

    if (error || !org) {
      return NextResponse.json({ error: error?.message || "Failed to create organization" }, { status: 500 });
    }

    return NextResponse.json({ success: true, orgId: org.id });
  } catch (err) {
    return handleAuthError(err);
  }
}
