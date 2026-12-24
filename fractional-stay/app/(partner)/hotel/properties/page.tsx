import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";
import { HotelPropertiesClient } from "./hotel-properties-client";

export const metadata = {
  title: "My Properties & Spaces – FractionalStay Partner",
  description: "Manage multiple dormitories, flats, and hotels under your verified host account.",
};

export default async function HotelPropertiesPage() {
  const { hotelId, orgId, org } = await getHotelPartnerContext();
  const admin = createServiceClient();

  let targetOrgId = orgId || org?.id;

  if (!targetOrgId && process.env.NODE_ENV !== "production") {
    const { data: defaultOrg } = await admin
      .from("organizations")
      .select("id")
      .limit(1)
      .maybeSingle();
    targetOrgId = defaultOrg?.id;
  }

  let properties: any[] = [];

  if (targetOrgId) {
    const { data: hotels } = await admin
      .from("hotels")
      .select(`
        id, name, address, city, state, pincode, category, is_active, approved_at, created_at,
        verification_status, admin_notes, verification_documents, gender_policy, amenities, images,
        room_types(id, name, unit_type, total_units, bathrooms_count, base_hourly_rate, capacity),
        rooms(id, status)
      `)
      .eq("org_id", targetOrgId)
      .order("created_at", { ascending: false });

    if (hotels && hotels.length > 0) {
      properties = hotels.map((h: any) => {
        const primaryRoomType = h.room_types?.[0];
        const totalUnits = h.rooms?.length || primaryRoomType?.total_units || 1;
        const availableUnits = h.rooms?.filter((r: any) => r.status === "available").length ?? totalUnits;

        return {
          id: h.id,
          name: h.name,
          address: h.address,
          city: h.city,
          state: h.state,
          category: h.category,
          gender_policy: h.gender_policy,
          is_active: h.is_active,
          approved_at: h.approved_at,
          verification_status: h.verification_status || (h.approved_at ? "APPROVED" : "PENDING_VERIFICATION"),
          admin_notes: h.admin_notes,
          verification_documents: h.verification_documents || [],
          total_units: totalUnits,
          available_units: availableUnits,
          unit_type: primaryRoomType?.unit_type || (h.category === "dormitory" ? "BED" : h.category === "serviced_apartment" ? "ENTIRE_FLAT" : "ROOM"),
          base_hourly_rate: primaryRoomType?.base_hourly_rate || 199,
          bathrooms_count: primaryRoomType?.bathrooms_count || 1,
        };
      });
    }
  }

  return (
    <HotelPropertiesClient
      initialProperties={properties}
      currentActiveHotelId={hotelId}
    />
  );
}
