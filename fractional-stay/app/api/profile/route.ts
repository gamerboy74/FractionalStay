import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const UpdateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").optional(),
  phone: z.string().trim().optional(),
  city: z.string().trim().optional(),
  upi_id: z.string().trim().optional(),
  emergency_phone: z.string().trim().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, full_name, phone, avatar_url, role, id_verified, city, upi_id, emergency_phone, created_at")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: {
        id: user.id,
        email: user.email,
        full_name: profile?.full_name || user.user_metadata?.full_name || "",
        phone: profile?.phone || "",
        avatar_url: profile?.avatar_url || null,
        role: profile?.role || "CUSTOMER",
        id_verified: Boolean(profile?.id_verified),
        city: profile?.city || "",
        upi_id: profile?.upi_id || "",
        emergency_phone: profile?.emergency_phone || "",
        created_at: profile?.created_at || user.created_at,
      },
    });
  } catch (err: any) {
    console.error("[api/profile GET] Exception:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.full_name !== undefined) updatePayload.full_name = parsed.data.full_name;
    if (parsed.data.phone !== undefined) updatePayload.phone = parsed.data.phone;
    if (parsed.data.city !== undefined) updatePayload.city = parsed.data.city || null;
    if (parsed.data.upi_id !== undefined) updatePayload.upi_id = parsed.data.upi_id || null;
    if (parsed.data.emergency_phone !== undefined) updatePayload.emergency_phone = parsed.data.emergency_phone || null;

    const { data: updated, error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id)
      .select("id, full_name, phone, avatar_url, role, id_verified, city, upi_id, emergency_phone, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        email: user.email,
      },
    });
  } catch (err: any) {
    console.error("[api/profile PATCH] Exception:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
