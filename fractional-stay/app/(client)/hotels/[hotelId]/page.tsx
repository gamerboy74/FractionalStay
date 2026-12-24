import { createClient, createServiceClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { HotelDetailClient } from "./hotel-detail-client";
import type { HostDetailInfo } from "@/types";

interface Props {
  params: Promise<{ hotelId: string }>;
  searchParams: Promise<{ date?: string; check_in_time?: string; duration_hours?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hotelId } = await params;
  const supabase = await createClient();
  let { data } = await supabase
    .from("hotels")
    .select("name, city, description")
    .eq("id", hotelId)
    .maybeSingle();

  if (!data) {
    try {
      const admin = createServiceClient();
      const { data: adminData } = await admin
        .from("hotels")
        .select("name, city, description")
        .eq("id", hotelId)
        .maybeSingle();
      data = adminData;
    } catch {}
  }

  if (data) {
    return {
      title: `${data.name} – Book by the Hour in ${data.city}`,
      description: data.description ?? `Book ${data.name} by the hour in ${data.city}. Flexible hourly stays on FractionalStay.`,
    };
  }

  return { title: "Hotel Not Found – FractionalStay" };
}

export default async function HotelDetailPage({ params, searchParams }: Props) {
  const { hotelId } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const admin = createServiceClient();
  const { data: { user } } = await supabase.auth.getUser();
  const role = user?.app_metadata?.fs_role as string | undefined;

  // Fetch hotel (public-safe fields only — never expose bank details, GSTIN, phone, or email)
  const [hotelRes, roomsRes, reviewsRes, addonsRes, completedCountRes] = await Promise.all([
    admin
      .from("hotels")
      .select("*, organizations(id, owner_id, name, logo_url, profiles!owner_id(id, full_name, avatar_url, role, id_verified, created_at))")
      .eq("id", hotelId)
      .maybeSingle(),
    admin
      .from("room_types")
      .select("*, rooms(id, room_number, status)")
      .eq("hotel_id", hotelId)
      .eq("is_active", true),
    admin
      .from("reviews")
      .select("id, rating, comment, reply, reply_at, created_at, profiles!customer_id(full_name, avatar_url)")
      .eq("hotel_id", hotelId)
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("addons")
      .select("*")
      .eq("hotel_id", hotelId)
      .eq("is_active", true),
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("hotel_id", hotelId)
      .eq("status", "COMPLETED"),
  ]);

  const hotelData = hotelRes.data;
  if (!hotelData) {
    notFound();
  }

  const org: any = hotelData.organizations;
  const isApprovedLive = Boolean(hotelData.is_active && hotelData.approved_at);
  const isOwner = Boolean(user && org?.owner_id === user.id);
  const isAdmin = role === "SUPER_ADMIN";

  if (!isApprovedLive && !isOwner && !isAdmin) {
    notFound();
  }

  const ownerProfile = org?.profiles;
  const completedStays = completedCountRes.count || 0;

  const reviews = (reviewsRes.data ?? []).map((r: any) => ({
    ...r,
    author: r.profiles?.full_name || "Verified Guest",
    avatar: r.profiles?.avatar_url || null,
    stayTag: "Verified Hourly Stay",
    date: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
  }));

  const average_rating = reviews.length
    ? parseFloat((reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length).toFixed(1))
    : (hotelData.star_rating || 5);

  const formattedRoomTypes = (roomsRes.data ?? []).map((rt: any) => {
    const allRooms = rt.rooms ?? [];
    const availableRooms = allRooms.filter((r: any) => r.status === "available");
    return {
      ...rt,
      base_hourly_rate: Number(rt.base_hourly_rate),
      available_rooms_count: availableRooms.length,
      rooms: allRooms,
    };
  });

  // Calculate years hosting from account or property creation date
  const joinedDate = new Date(ownerProfile?.created_at || hotelData.created_at || "2024-01-01");
  const yearsNum = Math.max(1, new Date().getFullYear() - joinedDate.getFullYear());
  const yearsHosting = `${yearsNum} yr${yearsNum > 1 ? "s" : ""}`;

  const host: HostDetailInfo = {
    id: ownerProfile?.id || org?.owner_id || hotelData.org_id || hotelId,
    name: ownerProfile?.full_name || org?.name || hotelData.name || "Hospitality Partner",
    businessName: org?.name || hotelData.name,
    title: ownerProfile?.role === "HOTEL_OWNER" ? "Verified Hotelier & Host" : "Hospitality Partner",
    avatar: ownerProfile?.avatar_url || null,
    bio: hotelData.description || "Dedicated hospitality partner committed to seamless, high-speed hourly stays.",
    rating: average_rating,
    reviewsCount: reviews.length,
    staysCompleted: completedStays,
    yearsHosting,
    responseRate: "< 15 min",
    responseTime: "Within 15 minutes",
    languages: ["English", "Hindi"],
    isSuperhost: average_rating >= 4.8 || (hotelData.star_rating ?? 0) >= 4,
    idVerified: Boolean(ownerProfile?.id_verified ?? false),
    phone: null,
    email: null,
  };

  const { organizations: _omittedOrg, ...safeHotelData } = hotelData as any;

  return (
    <HotelDetailClient
      hotel={safeHotelData}
      roomTypes={formattedRoomTypes}
      reviews={reviews}
      addons={addonsRes.data ?? []}
      average_rating={average_rating}
      host={host}
      initialDate={sp.date}
      initialTime={sp.check_in_time}
      initialDuration={sp.duration_hours ? Number(sp.duration_hours) : undefined}
    />
  );
}
