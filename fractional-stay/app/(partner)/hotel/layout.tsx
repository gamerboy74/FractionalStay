import { redirect } from "next/navigation";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { HotelPartnerShell } from "@/components/layout/hotel-partner-shell";

const HOTEL_ROLES = new Set(["HOTEL_OWNER", "HOTEL_STAFF", "SUPER_ADMIN"]);

export default async function HotelLayout({ children }: { children: React.ReactNode }) {
  const { user, hotel, org, orgId, hotelId } = await getHotelPartnerContext();

  if (!user) {
    redirect("/login?from=/hotel/dashboard");
  }

  const role = user.app_metadata?.fs_role as string | undefined;
  if (!role || !HOTEL_ROLES.has(role)) {
    redirect("/");
  }

  const activeOrg = {
    id: orgId,
    name: org?.name || hotel?.name || "Hotel Management",
    activeHotelId: hotel?.id || hotelId,
    hotels:
      org?.hotels && org.hotels.length > 0
        ? org.hotels
        : hotel
        ? [
            {
              id: hotel.id,
              name: hotel.name,
              property_type: hotel.category || hotel.property_type || "HOTEL",
              city: hotel.city,
              is_active: hotel.is_active ?? false,
              verification_status: hotel.verification_status || (hotel.is_active ? "APPROVED" : "PENDING_VERIFICATION"),
            },
          ]
        : [],
  };

  return (
    <HotelPartnerShell org={activeOrg as any}>
      {children}
    </HotelPartnerShell>
  );
}
