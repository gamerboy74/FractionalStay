import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";
import { createServiceClient } from "@/lib/supabase/server";
import { UserRole } from "@/types";

const UpdateUserSchema = z.object({
  user_id: z.string().uuid("Valid user_id UUID is required"),
  role: z.enum(["SUPER_ADMIN", "HOTEL_OWNER", "HOTEL_STAFF", "CUSTOMER"]).optional(),
  id_verified: z.boolean().optional(),
});

/**
 * GET /api/admin/users
 * SuperAdmin list of platform users and assigned roles
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.toLowerCase().trim();
    const role = searchParams.get("role");

    let query = admin
      .from("profiles")
      .select("id, role, full_name, phone, avatar_url, id_verified, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (role && role !== "ALL") {
      query = query.eq("role", role);
    }

    const { data: users, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let items = users ?? [];

    if (search) {
      items = items.filter(
        (u: any) =>
          (u.full_name && u.full_name.toLowerCase().includes(search)) ||
          (u.phone && u.phone.includes(search)) ||
          u.id.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ success: true, data: items });
  } catch (err) {
    return handleAuthError(err);
  }
}

/**
 * PATCH /api/admin/users
 * SuperAdmin elevate / modify user role or toggle DigiLocker verification
 */
export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const admin = createServiceClient();

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = UpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
    }

    const { user_id, role, id_verified } = parsed.data;

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (role !== undefined) {
      updatePayload.role = role as UserRole;
    }
    if (id_verified !== undefined) {
      updatePayload.id_verified = id_verified;
    }

    const { data: updatedProfile, error: profileError } = await admin
      .from("profiles")
      .update(updatePayload)
      .eq("id", user_id)
      .select()
      .maybeSingle();

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }
    if (!updatedProfile) {
      return NextResponse.json({ error: "User profile not found" }, { status: 404 });
    }

    if (role) {
      const { error: authErr } = await admin.auth.admin.updateUserById(user_id, {
        app_metadata: { fs_role: role },
      });
      if (authErr) {
        return NextResponse.json({ error: authErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      user: updatedProfile,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
