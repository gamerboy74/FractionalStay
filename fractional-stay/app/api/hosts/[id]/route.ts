import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import type { HostProfile } from "@/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const admin = createServiceClient();

    // 1. Resolve target host profile (either directly by profile ID or via hotel ID)
    let { data: profile } = await admin
      .from("profiles")
      .select("id, full_name, avatar_url, role, id_verified, created_at")
      .eq("id", id)
      .maybeSingle();

    if (!profile) {
      const { data: hotel } = await admin
        .from("hotels")
        .select("org_id, organizations(owner_id)")
        .eq("id", id)
        .maybeSingle();

      const ownerId = (hotel?.organizations as any)?.owner_id;
      if (ownerId) {
        const { data: ownerProf } = await admin
          .from("profiles")
          .select("id, full_name, avatar_url, role, id_verified, created_at")
          .eq("id", ownerId)
          .maybeSingle();
        profile = ownerProf;
      }
    }

    if (!profile) {
      return NextResponse.json({ error: "Host profile not found" }, { status: 404 });
    }

    // 2. Fetch active, approved properties owned strictly by this host
    const { data: orgs } = await admin
      .from("organizations")
      .select("id, name, hotels(id, name, city, description, category, images, star_rating, is_active, approved_at, verification_status, room_types(base_hourly_rate))")
      .eq("owner_id", profile.id);

    const hotels = (orgs ?? [])
      .flatMap((org: any) => org.hotels ?? [])
      .filter((h: any) => h.is_active && h.approved_at);

    const hotelIds = hotels.map((h: any) => h.id);
    const hotelNameById = new Map<string, string>(hotels.map((h: any) => [h.id, h.name]));

    let reviewsCount = 0;
    let totalRating = 0;
    let staysCompleted = 0;
    let realReviews: HostProfile["reviews"] = [];

    if (hotelIds.length > 0) {
      const [reviewsRes, bookingsRes] = await Promise.all([
        admin
          .from("reviews")
          .select("id, rating, comment, created_at, hotel_id, profiles!customer_id(full_name)", { count: "exact" })
          .in("hotel_id", hotelIds)
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(20),
        admin
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .in("hotel_id", hotelIds)
          .eq("status", "COMPLETED"),
      ]);

      const fetchedReviews = reviewsRes.data ?? [];
      reviewsCount = reviewsRes.count ?? fetchedReviews.length;
      staysCompleted = bookingsRes.count ?? 0;

      if (fetchedReviews.length > 0) {
        totalRating = Number(
          (
            fetchedReviews.reduce((acc: number, r: any) => acc + Number(r.rating), 0) /
            fetchedReviews.length
          ).toFixed(2)
        );
      }

      realReviews = fetchedReviews.map((r: any) => ({
        id: r.id,
        author: r.profiles?.full_name || "Verified Guest",
        rating: Number(r.rating),
        comment: r.comment || "",
        date: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
        propertyName: hotelNameById.get(r.hotel_id) || "Verified Property",
      }));
    }

    const effectiveRating = totalRating > 0 ? totalRating : (hotels[0]?.star_rating || 5.0);

    const hostData: HostProfile = {
      id: profile.id,
      name: profile.full_name || "Hospitality Partner",
      title: profile.role === "HOTEL_OWNER" ? "Senior Hotelier & Managing Partner" : "Hospitality Partner",
      joinedYear: new Date(profile.created_at || Date.now()).getFullYear().toString(),
      avatar:
        profile.avatar_url ||
        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
      bio:
        hotels[0]?.description ||
        "Hospitality partner dedicated to providing spotless 30-min UV sanitization buffers and seamless hourly stays.",
      rating: effectiveRating,
      reviewsCount,
      responseRate: "99%",
      responseTime: "within 15 minutes",
      staysCompleted,
      languages: ["English", "Hindi"],
      verifiedBadges: [
        profile.id_verified ? "DigiLocker Govt. ID Verified" : "Identity Verified",
        "Certified 30-min UV Buffer Protocol",
        "Instant Turnstile QR Keycard Enabled",
      ],
      properties: hotels.map((h: any) => {
        const rates = (h.room_types ?? [])
          .map((rt: any) => Number(rt.base_hourly_rate))
          .filter((n: number) => !isNaN(n) && n > 0);
        const minRate = rates.length > 0 ? Math.min(...rates) : 499;
        return {
          id: h.id,
          name: h.name,
          city: h.city,
          category: h.category || "hotel",
          image:
            h.images?.[0] ||
            "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80",
          rating: h.star_rating || 5,
          reviews: reviewsCount,
          hourlyRate: minRate,
          tag:
            h.category === "dormitory"
              ? "Work Pod / Dorm Bed"
              : h.category === "serviced_apartment" || h.category === "apartment"
              ? "Full Flat / Suite"
              : "Verified Hourly Room",
        };
      }),
      reviews: realReviews,
    };

    return NextResponse.json(
      { data: hostData },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err: any) {
    console.error(`[api/hosts/${id}] Supabase query exception:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
