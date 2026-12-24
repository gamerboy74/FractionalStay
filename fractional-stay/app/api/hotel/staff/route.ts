import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, requireHotelOwner, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const CreateStaffSchema = z.object({
  hotel_id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2, "Staff member name is required"),
  role: z.enum(["FRONT_DESK", "HOUSEKEEPING_LEAD", "PROPERTY_MANAGER", "SECURITY"]).default("FRONT_DESK"),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().optional().default(""),
  status: z.enum(["ON_DUTY", "OFF_DUTY"]).default("ON_DUTY"),
  shift_timing: z.string().trim().optional().default("08:00 AM – 04:00 PM (Morning)"),
  qr_access_granted: z.boolean().default(true),
  assigned_floors: z.string().trim().optional().default("Main Reception"),
});

const PatchStaffSchema = z.object({
  id: z.string().uuid("Valid staff id is required"),
  role: z.enum(["FRONT_DESK", "HOUSEKEEPING_LEAD", "PROPERTY_MANAGER", "SECURITY"]).optional(),
  status: z.enum(["ON_DUTY", "OFF_DUTY"]).optional(),
  shift_timing: z.string().trim().optional(),
  qr_access_granted: z.boolean().optional(),
  assigned_floors: z.string().trim().optional(),
  is_active: z.boolean().optional(),
});

function formatStaffRow(r: any) {
  return {
    id: r.id,
    hotel_id: r.hotel_id,
    user_id: r.user_id,
    full_name: r.full_name || "Staff Member",
    role: r.staff_role,
    email: r.email || "",
    phone: r.phone || "",
    status: r.status || "ON_DUTY",
    shift_timing: r.shift_timing || "08:00 AM – 04:00 PM (Morning)",
    qr_access_granted: Boolean(r.qr_access_granted),
    assigned_floors: r.assigned_floors || "Main Reception",
    joined_at: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
  };
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId } = await getHotelPartnerContext();
    const targetHotelId = new URL(request.url).searchParams.get("hotel_id") || hotelId;

    if (!targetHotelId) {
      return NextResponse.json({ success: true, data: [] });
    }

    await verifyHotelAccess(targetHotelId, ctx);
    const admin = createServiceClient();

    const { data, error } = await admin
      .from("hotel_staff")
      .select("*")
      .eq("hotel_id", targetHotelId)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: (data ?? []).map(formatStaffRow) });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const { hotelId } = await getHotelPartnerContext();
    const rawBody = await request.json().catch(() => null);
    const parsed = CreateStaffSchema.safeParse(rawBody);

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
    const admin = createServiceClient();

    const { data, error } = await admin
      .from("hotel_staff")
      .insert({
        hotel_id: targetHotelId,
        staff_role: parsed.data.role,
        full_name: parsed.data.full_name,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        status: parsed.data.status,
        shift_timing: parsed.data.shift_timing,
        qr_access_granted: parsed.data.qr_access_granted,
        assigned_floors: parsed.data.assigned_floors,
        is_active: true,
      })
      .select()
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Failed to add staff member" }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, member: formatStaffRow(data), message: "Staff member successfully registered!" },
      { status: 201 }
    );
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const rawBody = await request.json().catch(() => null);
    const parsed = PatchStaffSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const admin = createServiceClient();
    const { data: existing, error: fetchErr } = await admin
      .from("hotel_staff")
      .select("id, hotel_id")
      .eq("id", parsed.data.id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    await verifyHotelAccess(existing.hotel_id, ctx);

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.role !== undefined) updatePayload.staff_role = parsed.data.role;
    if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;
    if (parsed.data.shift_timing !== undefined) updatePayload.shift_timing = parsed.data.shift_timing;
    if (parsed.data.qr_access_granted !== undefined) updatePayload.qr_access_granted = parsed.data.qr_access_granted;
    if (parsed.data.assigned_floors !== undefined) updatePayload.assigned_floors = parsed.data.assigned_floors;
    if (parsed.data.is_active !== undefined) updatePayload.is_active = parsed.data.is_active;

    const { data: updated, error } = await admin
      .from("hotel_staff")
      .update(updatePayload)
      .eq("id", parsed.data.id)
      .eq("hotel_id", existing.hotel_id)
      .select()
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || "Failed to update staff member" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      member: formatStaffRow(updated),
      message: "Staff member updated successfully",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Staff id parameter required" }, { status: 400 });
    }

    const admin = createServiceClient();
    const { data: existing, error: fetchErr } = await admin
      .from("hotel_staff")
      .select("id, hotel_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    await verifyHotelAccess(existing.hotel_id, ctx);

    const { error } = await admin
      .from("hotel_staff")
      .delete()
      .eq("id", id)
      .eq("hotel_id", existing.hotel_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      id,
      message: "Staff member removed from roster.",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
