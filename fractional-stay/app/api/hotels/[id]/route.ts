import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const role = user?.app_metadata?.fs_role as string | undefined;

    // Fetch strictly public-safe fields (never expose bank details, GSTIN, phone, or email publicly)
    const publicSelect = `
      id, org_id, name, description, address, city, state, country, pincode,
      lat, lng, star_rating, category, amenities, images, check_in_policy,
      cancellation_policy, is_active, approved_at, verification_status,
      is_paused_today, pause_reason, paused_until, gender_policy, rules_and_restrictions,
      created_at, updated_at,
      room_types(*, rooms(id, room_number, status)),
      addons(*),
      reviews(*, profiles!customer_id(full_name, avatar_url)),
      organizations(id, owner_id, name, logo_url, profiles!owner_id(id, full_name, avatar_url, role, id_verified, created_at))
    `;

    const admin = createServiceClient();
    const { data, error } = await admin
      .from("hotels")
      .select(publicSelect)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    // Only expose inactive/unapproved properties to their owner or SUPER_ADMIN
    const isApprovedLive = Boolean(data.is_active && data.approved_at);
    const isOwner = Boolean(user && data.organizations && (data.organizations as any).owner_id === user.id);
    const isAdmin = role === "SUPER_ADMIN";
    if (!isApprovedLive && !isOwner && !isAdmin) {
      return NextResponse.json({ error: "Hotel not found" }, { status: 404 });
    }

    const reviews = (data.reviews ?? []).filter((r: any) => r.is_published !== false);
    const average_rating = reviews.length
      ? parseFloat((reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length).toFixed(1))
      : (data.star_rating || 5);

    const formattedRoomTypes = (data.room_types ?? []).map((rt: any) => {
      const allRooms = rt.rooms ?? [];
      const availableRooms = allRooms.filter((r: any) => r.status === "available");
      return {
        ...rt,
        base_hourly_rate: Number(rt.base_hourly_rate),
        available_rooms_count: availableRooms.length,
        rooms: allRooms,
      };
    });

    const formattedReviews = reviews.map((r: any) => ({
      ...r,
      author: r.profiles?.full_name || "Verified Guest",
      avatar: r.profiles?.avatar_url || null,
      stayTag: "Verified Hourly Stay",
      date: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
    }));

    const org: any = data.organizations;
    const ownerProfile = org?.profiles;
    const joinedDate = new Date(ownerProfile?.created_at || data.created_at || "2024-01-01");
    const yearsNum = Math.max(1, new Date().getFullYear() - joinedDate.getFullYear());

    const host = {
      id: ownerProfile?.id || org?.owner_id || data.org_id || data.id,
      name: ownerProfile?.full_name || org?.name || data.name || "Hospitality Partner",
      businessName: org?.name || data.name,
      title: ownerProfile?.role === "HOTEL_OWNER" ? "Verified Hotelier & Host" : "Hospitality Partner",
      avatar: ownerProfile?.avatar_url || null,
      bio: data.description || "Dedicated hospitality partner committed to seamless, high-speed hourly stays.",
      rating: average_rating,
      reviewsCount: reviews.length,
      yearsHosting: `${yearsNum} yr${yearsNum > 1 ? "s" : ""}`,
      responseRate: "< 15 min",
      responseTime: "Within 15 minutes",
      languages: ["English", "Hindi"],
      isSuperhost: average_rating >= 4.8 || (data.star_rating ?? 0) >= 4,
      idVerified: Boolean(ownerProfile?.id_verified ?? false),
    };

    const { organizations: _omittedOrg, ...safeHotel } = data as any;

    return NextResponse.json(
      {
        data: {
          ...safeHotel,
          room_types: formattedRoomTypes,
          addons: data.addons ?? [],
          reviews: formattedReviews,
          average_rating,
          review_count: reviews.length,
          host,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err: any) {
    console.error(`[api/hotels/${id}] Exception:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
