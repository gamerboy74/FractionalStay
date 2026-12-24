import { createClient } from "@/lib/supabase/server";
import { AdminUsersClient, type AdminUserItem } from "./admin-users-client";

export const metadata = {
  title: "Users – FractionalStay Admin",
};

export default async function AdminUsersPage() {
  const supabase = await createClient();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, role, full_name, phone, id_verified, created_at")
    .order("created_at", { ascending: false });

  const items: AdminUserItem[] = (profiles ?? []).map((p) => ({
    id: p.id,
    full_name: p.full_name ?? "User",
    phone: p.phone ?? "-",
    role: p.role,
    id_verified: p.id_verified,
    created_at: p.created_at,
  }));

  return <AdminUsersClient initialUsers={items} />;
}
