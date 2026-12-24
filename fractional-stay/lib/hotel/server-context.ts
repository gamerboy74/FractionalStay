import { createClient, createServiceClient } from "@/lib/supabase/server";
import { headers, cookies } from "next/headers";

export interface HotelPartnerContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: any | null;
  hotelId: string;
  hotel: any;
  orgId: string;
  org: any;
  isOwner: boolean;
  isStaff: boolean;
  isDemo: boolean;
}

const EMPTY_CONTEXT = (supabase: Awaited<ReturnType<typeof createClient>>, user: any | null): HotelPartnerContext => ({
  supabase,
  user,
  hotelId: "",
  hotel: null,
  orgId: "",
  org: null,
  isOwner: false,
  isStaff: false,
  isDemo: false,
});

/**
 * Resolves the active hotel partner context for server components and API route handlers.
 * Strictly requires an authenticated user with HOTEL_OWNER, HOTEL_STAFF, or SUPER_ADMIN role
 * from server-controlled app_metadata.fs_role (never trusts user_metadata or unauthenticated cookies).
 */
export async function getHotelPartnerContext(): Promise<HotelPartnerContext> {
  const supabase = await createClient();
  let user: any = null;

  try {
    const authRes = await supabase.auth.getUser();
    user = authRes.data?.user ?? null;

    if (!user) {
      const headerList = await headers();
      const authHeader = headerList.get("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.replace("Bearer ", "");
        const tokenRes = await supabase.auth.getUser(token);
        if (tokenRes.data?.user) {
          user = tokenRes.data.user;
        }
      }
    }
  } catch (err) {
    console.warn("[getHotelPartnerContext] Supabase auth check notice:", err);
  }

  if (!user) {
    return EMPTY_CONTEXT(supabase, null);
  }

  const role = (user.app_metadata?.fs_role as string | undefined) || "CUSTOMER";
  const cookieStore = await cookies().catch(() => null);
  const activeCookieHotelId = cookieStore?.get("fs_active_hotel_id")?.value;

  // 1. HOTEL_OWNER or SUPER_ADMIN: resolve owned organization & hotels
  if (role === "HOTEL_OWNER" || role === "SUPER_ADMIN") {
    const admin = createServiceClient();

    const { data: orgs } = await admin
      .from("organizations")
      .select("*, hotels(*)")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1);

    const org: any = orgs?.[0] ?? null;
    let hotel: any = null;

    if (org) {
      const hotelsList: any[] = Array.isArray(org.hotels) ? org.hotels : [];
      if (hotelsList.length > 0) {
        hotel = activeCookieHotelId
          ? hotelsList.find((h) => h.id === activeCookieHotelId) || hotelsList[0]
          : hotelsList[0];
      }
      org.hotels = hotelsList;
    } else if (role === "SUPER_ADMIN" && activeCookieHotelId) {
      // Super Admin may inspect a specific hotel via fs_active_hotel_id
      const { data: matched } = await admin
        .from("hotels")
        .select("*, organizations(*)")
        .eq("id", activeCookieHotelId)
        .maybeSingle();

      if (matched) {
        hotel = matched;
        const matchedOrg = matched.organizations ?? {
          id: matched.org_id,
          name: matched.name,
          gstin: "",
          business_reg_number: "",
        };
        return {
          supabase,
          user,
          hotelId: hotel.id,
          hotel,
          orgId: matchedOrg.id,
          org: { ...matchedOrg, hotels: [hotel] },
          isOwner: true,
          isStaff: true,
          isDemo: false,
        };
      }
    }

    return {
      supabase,
      user,
      hotelId: hotel?.id ?? "",
      hotel,
      orgId: org?.id ?? "",
      org,
      isOwner: true,
      isStaff: true,
      isDemo: false,
    };
  }

  // 2. HOTEL_STAFF: resolve strictly via active hotel_staff memberships
  if (role === "HOTEL_STAFF") {
    const admin = createServiceClient();
    const { data: memberships, error: staffErr } = await admin
      .from("hotel_staff")
      .select("hotel_id, staff_role, hotels(*, organizations(*))")
      .eq("user_id", user.id)
      .eq("is_active", true);

    if (!staffErr && memberships && memberships.length > 0) {
      const assignedHotels = memberships
        .map((m: any) => m.hotels)
        .filter(Boolean);

      if (assignedHotels.length > 0) {
        const hotel = activeCookieHotelId
          ? assignedHotels.find((h: any) => h.id === activeCookieHotelId) || assignedHotels[0]
          : assignedHotels[0];
        const org = hotel.organizations ?? {
          id: hotel.org_id,
          name: hotel.name,
          gstin: "",
          business_reg_number: "",
        };

        return {
          supabase,
          user,
          hotelId: hotel.id,
          hotel,
          orgId: org.id,
          org: { ...org, hotels: assignedHotels },
          isOwner: false,
          isStaff: true,
          isDemo: false,
        };
      }
    }

    return EMPTY_CONTEXT(supabase, user);
  }

  // 3. CUSTOMER or unrecognized role: no partner access
  return EMPTY_CONTEXT(supabase, user);
}
