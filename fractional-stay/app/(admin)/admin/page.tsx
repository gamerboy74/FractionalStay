import { createClient, createServiceClient } from "@/lib/supabase/server";
import { AdminDashboardClient } from "./admin-dashboard-client";

export const metadata = {
  title: "Super Admin Command Center – FractionalStay",
  description: "Platform-wide operations, occupancy monitoring, financial settlements, and compliance.",
};

export default async function AdminDashboardPage() {
  const admin = createServiceClient();

  const [
    hotelsRes,
    bookingsRes,
    usersRes,
    revenueRes,
    recentBookingsRes,
    recentHotelsRes,
    recentReviewsRes,
  ] = await Promise.all([
    admin.from("hotels").select("id, is_active, approved_at, verification_status", { count: "exact" }),
    admin.from("bookings").select("id, status, total_amount, platform_fee, created_at"),
    admin.from("profiles").select("id, role, id_verified, created_at", { count: "exact" }),
    admin
      .from("bookings")
      .select("total_amount, platform_fee, created_at")
      .not("status", "in", "(CANCELLED,EXPIRED)")
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()),
    admin
      .from("bookings")
      .select(`
        id, booking_ref, duration_hours, total_amount, status, created_at, check_in_at, hotel_id,
        hotels(name, city),
        profiles!customer_id(full_name)
      `)
      .order("created_at", { ascending: false })
      .limit(6),
    admin
      .from("hotels")
      .select("id, name, city, category, is_active, verification_status, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    admin
      .from("reviews")
      .select(`
        id, rating, comment, is_published, created_at, hotel_id,
        hotels(name),
        profiles!customer_id(full_name)
      `)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const hotels = hotelsRes.data ?? [];
  const bookings = bookingsRes.data ?? [];
  const users = usersRes.data ?? [];
  const revenue = revenueRes.data ?? [];

  const totalHotels = hotels.length;
  const activeHotels = hotels.filter((h: any) => h.is_active).length;
  const pendingHotels = hotels.filter(
    (h: any) => !h.approved_at || h.verification_status === "PENDING_VERIFICATION"
  ).length;

  const totalUsers = users.length;
  const verifiedUsers = users.filter((u: any) => u.id_verified).length;

  const totalBookings = bookings.length;
  const inHouseCount = bookings.filter((b: any) => b.status === "CHECKED_IN").length;
  const totalRevenue = revenue.reduce((s: number, b: any) => s + (b.total_amount ?? 0), 0);
  const platformFees = revenue.reduce((s: number, b: any) => s + (b.platform_fee ?? 0), 0);

  // 30-day revenue chart
  const chartData = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    const dayRevenue = revenue
      .filter((b: any) => b.created_at?.startsWith(key))
      .reduce((s: number, b: any) => s + (b.total_amount ?? 0), 0);
    const dayFees = revenue
      .filter((b: any) => b.created_at?.startsWith(key))
      .reduce((s: number, b: any) => s + (b.platform_fee ?? 0), 0);

    return {
      date: d.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
      revenue: dayRevenue,
      fees: dayFees,
    };
  });

  const recentBookings = (recentBookingsRes.data ?? []).map((b: any) => ({
    id: b.id,
    booking_ref: b.booking_ref,
    hotel_id: b.hotel_id,
    hotel_name: b.hotels?.name || "Partner Hotel",
    hotel_city: b.hotels?.city || "",
    customer_name: b.profiles?.full_name || "Guest",
    duration_hours: Number(b.duration_hours),
    total_amount: Number(b.total_amount),
    status: b.status,
    created_at: b.created_at,
  }));

  const recentHotels = (recentHotelsRes.data ?? []).map((h: any) => ({
    id: h.id,
    name: h.name,
    city: h.city,
    category: h.category,
    is_active: h.is_active,
    verification_status: h.verification_status,
    created_at: h.created_at,
  }));

  const recentReviews = (recentReviewsRes.data ?? []).map((r: any) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    hotel_name: r.hotels?.name || "Property",
    hotel_id: r.hotel_id,
    customer_name: r.profiles?.full_name || "Verified Guest",
    created_at: r.created_at,
  }));

  return (
    <AdminDashboardClient
      totalHotels={totalHotels}
      activeHotels={activeHotels}
      pendingHotels={pendingHotels}
      totalUsers={totalUsers}
      verifiedUsers={verifiedUsers}
      totalBookings={totalBookings}
      inHouseCount={inHouseCount}
      totalRevenue={totalRevenue}
      platformFees={platformFees}
      chartData={chartData}
      recentBookings={recentBookings}
      recentHotels={recentHotels}
      recentReviews={recentReviews}
    />
  );
}
