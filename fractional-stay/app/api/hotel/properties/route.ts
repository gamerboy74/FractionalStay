import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelOwner, requireHotelStaff, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const CreatePropertySchema = z.object({
  hotel_name: z.string().trim().min(2, "Property name is required"),
  category: z.enum(["hotel", "dormitory", "serviced_apartment", "guest_house", "apartment"]).default("dormitory"),
  address: z.string().trim().optional(),
  city: z.string().trim().min(1).default("Ranchi"),
  state: z.string().trim().min(1).default("Jharkhand"),
  pincode: z.string().trim().min(4).default("834001"),
  description: z.string().trim().optional(),
  lat: z.union([z.number(), z.string()]).optional(),
  lng: z.union([z.number(), z.string()]).optional(),
  gender_policy: z.enum(["MIXED", "MALE_ONLY", "FEMALE_ONLY"]).default("MIXED"),
  rules_and_restrictions: z.string().trim().optional(),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  verification_documents: z.array(z.any()).default([]),
  inventory: z.object({
    unit_type: z.enum(["ROOM", "BED", "ENTIRE_FLAT"]).optional(),
    unit_name: z.string().trim().optional(),
    description: z.string().trim().optional(),
    total_units: z.number().int().min(1).max(50).optional(),
    base_hourly_rate: z.number().positive().optional(),
    capacity: z.number().int().min(1).max(20).optional(),
    min_hours: z.number().int().min(1).max(12).optional(),
    max_hours: z.number().int().min(1).max(24).optional(),
    bathrooms_count: z.number().int().min(1).max(20).optional(),
  }).optional(),
});

/**
 * GET /api/hotel/properties
 * Returns all properties/spaces accessible to the authenticated partner/staff user.
 */
export async function GET() {
  try {
    await requireHotelStaff();
    const { orgId, org } = await getHotelPartnerContext();
    const targetOrgId = orgId || org?.id;

    if (!targetOrgId) {
      return NextResponse.json({ success: true, data: [] });
    }

    const admin = createServiceClient();
    const { data: hotels, error } = await admin
      .from("hotels")
      .select(`
        id, name, address, city, state, pincode, category, is_active, approved_at, created_at,
        verification_status, admin_notes, verification_documents, gender_policy, amenities, images,
        room_types(id, name, unit_type, total_units, bathrooms_count, base_hourly_rate, capacity),
        rooms(id, status)
      `)
      .eq("org_id", targetOrgId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const enriched = (hotels || []).map((h: any) => {
      const primaryRoomType = h.room_types?.[0];
      const totalUnits = h.rooms?.length || primaryRoomType?.total_units || 1;
      const availableUnits = h.rooms?.filter((r: any) => r.status === "available").length ?? totalUnits;

      return {
        id: h.id,
        name: h.name,
        address: h.address,
        city: h.city,
        state: h.state,
        pincode: h.pincode,
        category: h.category,
        gender_policy: h.gender_policy,
        is_active: h.is_active,
        approved_at: h.approved_at,
        verification_status: h.verification_status || (h.approved_at ? "APPROVED" : "PENDING_VERIFICATION"),
        admin_notes: h.admin_notes,
        verification_documents: h.verification_documents,
        amenities: h.amenities || [],
        images: h.images || [],
        total_units: totalUnits,
        available_units: availableUnits,
        unit_type: primaryRoomType?.unit_type || (h.category === "dormitory" ? "BED" : h.category === "serviced_apartment" ? "ENTIRE_FLAT" : "ROOM"),
        base_hourly_rate: primaryRoomType?.base_hourly_rate || 199,
        created_at: h.created_at,
      };
    });

    return NextResponse.json({ success: true, data: enriched });
  } catch (err) {
    return handleAuthError(err);
  }
}

/**
 * POST /api/hotel/properties
 * Property creation for authenticated Hotel Owners, attached strictly to their own organization.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const admin = createServiceClient();

    const rawBody = await request.json().catch(() => null);
    const parsed = CreatePropertySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const { data: ownerOrg } = await admin
      .from("organizations")
      .select("id")
      .eq("owner_id", ctx.user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!ownerOrg?.id) {
      return NextResponse.json(
        { error: "No organization found for your account. Complete organization onboarding first." },
        { status: 400 }
      );
    }

    const {
      hotel_name,
      category,
      address,
      city,
      state,
      pincode,
      description,
      lat,
      lng,
      gender_policy,
      rules_and_restrictions,
      amenities,
      images,
      verification_documents,
      inventory,
    } = parsed.data;

    const { data: hotel, error: hotelError } = await admin
      .from("hotels")
      .insert({
        org_id: ownerOrg.id,
        name: hotel_name,
        address: address || "Address not provided",
        city,
        state,
        country: "India",
        pincode,
        lat: typeof lat === "number" ? lat : parseFloat(String(lat ?? "")) || 23.3441,
        lng: typeof lng === "number" ? lng : parseFloat(String(lng ?? "")) || 85.3096,
        description: description || `${category.toUpperCase()} space in ${city}`,
        category,
        amenities,
        images: images.length > 0 ? images : [
          "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
        ],
        verification_status: "PENDING_VERIFICATION",
        is_active: false,
        approved_at: null,
        gender_policy,
        rules_and_restrictions: rules_and_restrictions || null,
        verification_documents,
      })
      .select("id")
      .single();

    if (hotelError || !hotel) {
      return NextResponse.json({ error: hotelError?.message || "Failed to create property" }, { status: 500 });
    }

    if (inventory) {
      const unitType = inventory.unit_type || (category === "dormitory" ? "BED" : category === "serviced_apartment" ? "ENTIRE_FLAT" : "ROOM");
      const totalUnits = Math.max(1, Math.min(inventory.total_units || (unitType === "BED" ? 6 : 1), 50));
      const hourlyRate = Number(inventory.base_hourly_rate) || (unitType === "BED" ? 199 : unitType === "ENTIRE_FLAT" ? 1200 : 499);

      const { data: roomType, error: rtError } = await admin
        .from("room_types")
        .insert({
          hotel_id: hotel.id,
          name: inventory.unit_name || (unitType === "BED" ? "Standard Bunk Bed" : unitType === "ENTIRE_FLAT" ? "Furnished Flat" : "Deluxe Room"),
          description: inventory.description || `${category.toUpperCase()} unit accommodation in ${city}`,
          capacity: unitType === "BED" ? 1 : unitType === "ENTIRE_FLAT" ? (inventory.capacity || 4) : 2,
          base_hourly_rate: hourlyRate,
          min_hours: inventory.min_hours || 1,
          max_hours: inventory.max_hours || 24,
          unit_type: unitType,
          gender_policy,
          bathrooms_count: inventory.bathrooms_count || (unitType === "BED" ? 3 : 1),
          total_units: totalUnits,
          is_active: true,
        })
        .select("id")
        .single();

      if (!rtError && roomType) {
        const roomsToInsert = [];
        for (let i = 1; i <= totalUnits; i++) {
          let label = `Room ${100 + i}`;
          if (unitType === "BED") label = `Bed #${i}`;
          if (unitType === "ENTIRE_FLAT") label = totalUnits === 1 ? "Entire Flat" : `Flat ${200 + i}`;

          roomsToInsert.push({
            hotel_id: hotel.id,
            room_type_id: roomType.id,
            room_number: label,
            floor: 1,
            status: "available",
          });
        }

        await admin.from("rooms").insert(roomsToInsert);
      }
    }

    return NextResponse.json({
      success: true,
      hotelId: hotel.id,
      verification_status: "PENDING_VERIFICATION",
      message: "Property created and submitted for Super Admin verification.",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
