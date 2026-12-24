import { createClient } from "@/lib/supabase/server";
import { AdminHotelsClient } from "./admin-hotels-client";

export default async function AdminHotelsPage() {
  const supabase = await createClient();

  const { data: hotels } = await supabase
    .from("hotels")
    .select(`
      id, name, address, city, state, pincode, category, is_active, approved_at, created_at,
      verification_status, admin_notes, verification_documents, gender_policy, amenities, images,
      organizations(name, owner_id, gstin, profiles!owner_id(full_name, phone)),
      room_types(id, name, capacity, base_hourly_rate, unit_type, total_units, bathrooms_count, gender_policy)
    `)
    .order("created_at", { ascending: false });

  return <AdminHotelsClient hotels={hotels ?? []} />;
}
