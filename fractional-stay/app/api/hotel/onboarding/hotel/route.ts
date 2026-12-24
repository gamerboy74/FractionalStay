import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelOwner, handleAuthError } from "@/lib/auth/guards";
import { createServiceClient } from "@/lib/supabase/server";

const OnboardingHotelSchema = z.object({
  org_id: z.string().uuid("Valid org_id is required"),
  hotel_name: z.string().trim().min(2, "Property name is required"),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  description: z.string().trim().optional(),
  lat: z.union([z.number(), z.string()]).optional(),
  lng: z.union([z.number(), z.string()]).optional(),
  category: z.enum(["hotel", "dormitory", "serviced_apartment", "guest_house", "apartment"]).default("hotel"),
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
 * POST /api/hotel/onboarding/hotel
 * Creates the property record under the authenticated owner's organization.
 * Gated by Super Admin verification: starts with verification_status = 'PENDING_VERIFICATION'
 * and is_active = false.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const rawBody = await request.json().catch(() => null);
    const parsed = OnboardingHotelSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const {
      org_id,
      hotel_name,
      address,
      city,
      state,
      pincode,
      description,
      lat,
      lng,
      category,
      gender_policy,
      rules_and_restrictions,
      amenities,
      images,
      verification_documents,
      inventory,
    } = parsed.data;

    const admin = createServiceClient();

    // Verify organization exists AND belongs to the authenticated owner (or Super Admin)
    const { data: org } = await admin
      .from("organizations")
      .select("id, owner_id")
      .eq("id", org_id)
      .maybeSingle();

    if (!org || (ctx.role !== "SUPER_ADMIN" && org.owner_id !== ctx.user.id)) {
      return NextResponse.json({ error: "Organization not found or unauthorized" }, { status: 403 });
    }

    const { data: existing } = await admin
      .from("hotels")
      .select("id, verification_status")
      .eq("org_id", org_id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({
        success: true,
        hotelId: existing.id,
        alreadyExists: true,
        verificationStatus: existing.verification_status,
      });
    }

    const resolvedCity = city || "Ranchi";
    const resolvedState = state || "Jharkhand";

    const { data: hotel, error: hotelError } = await admin
      .from("hotels")
      .insert({
        org_id,
        name: hotel_name,
        address: address || "Address not provided",
        city: resolvedCity,
        state: resolvedState,
        country: "India",
        pincode: pincode || "834001",
        lat: typeof lat === "number" ? lat : parseFloat(String(lat ?? "")) || 23.3441,
        lng: typeof lng === "number" ? lng : parseFloat(String(lng ?? "")) || 85.3096,
        description: description || null,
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
          description: inventory.description || `${category.toUpperCase()} unit accommodation in ${resolvedCity}`,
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
      message: "Property submitted successfully for Super Admin verification.",
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
