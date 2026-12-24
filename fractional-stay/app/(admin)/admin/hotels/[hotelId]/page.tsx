import { notFound } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { AdminHotelDetailClient } from "./admin-hotel-detail-client";

export const metadata = {
  title: "Property Inspection & Audit – FractionalStay Super Admin",
  description: "Detailed compliance review, inventory inspection, and commission override.",
};

export default async function AdminHotelDetailPage({
  params,
}: {
  params: Promise<{ hotelId: string }>;
}) {
  const { hotelId } = await params;
  const admin = createServiceClient();

  // 1. Fetch Hotel with Organization and Owner Profile
  const { data: hotel } = await admin
    .from("hotels")
    .select(`
      *,
      organizations(
        id, owner_id, name, logo_url, business_reg_number, gstin,
        stripe_connect_id, commission_rate, bank_account_number, ifsc_code, bank_name,
        profiles!owner_id(id, full_name, phone, id_verified)
      )
    `)
    .eq("id", hotelId)
    .maybeSingle();

  // If not found in DB, check if it's a known demo property or 404
  if (!hotel) {
    // Provide a fallback demo object if in development/preview
    if (process.env.NODE_ENV !== "production") {
      const demoData = {
        hotel: {
          id: hotelId,
          name: "Bloom Boutique Hotel (Inspection View)",
          description: "Premium hourly workspace & day-use suites near transit hubs.",
          address: "142 5th Block, Koramangala",
          city: "Bengaluru",
          state: "Karnataka",
          country: "India",
          pincode: "560095",
          lat: 12.9352,
          lng: 77.6245,
          star_rating: 4,
          category: "boutique",
          amenities: ["High-speed WiFi", "Air Conditioning", "Work Desk", "24/7 Power Backup", "En-suite Bath", "Digital QR Entry"],
          images: [
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop&q=80",
            "https://images.unsplash.com/photo-1582719508461-905c673771fd?w=800&auto=format&fit=crop&q=80"
          ],
          check_in_policy: "30-min UV cleaning buffer standard. Valid government ID required.",
          house_rules: "Quiet hours observed. Strictly non-smoking rooms.",
          cancellation_policy: "1_hour",
          is_active: true,
          approved_at: new Date().toISOString(),
          verification_status: "APPROVED",
          admin_notes: null,
          verification_documents: ["Trade_License_2025.pdf", "Electricity_Bill_Latest.pdf", "Fire_Safety_NOC.pdf"],
          rules_and_restrictions: "Couple friendly, student friendly.",
          gender_policy: "MIXED",
          created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
          organizations: {
            id: "org-demo",
            name: "Bloom Hospitality Ventures LLP",
            gstin: "29AABCU9603R1ZM",
            business_reg_number: "LLPIN-AAC-1092",
            commission_rate: 0.10,
            bank_name: "HDFC Bank (Verified)",
            bank_account_number: "••••••••9841",
            ifsc_code: "HDFC0001092",
            stripe_connect_id: "acct_demo_bloom",
            profiles: {
              full_name: "Vikram Malhotra",
              phone: "+91 98450 77112",
              id_verified: true,
            },
          },
        },
        roomTypes: [
          {
            id: "rt-1",
            name: "Executive Work Pod",
            capacity: 2,
            base_hourly_rate: 450,
            min_hours: 1,
            max_hours: 12,
            unit_type: "ROOM",
            total_units: 8,
            bathrooms_count: 1,
            gender_policy: "MIXED",
            is_active: true,
          },
          {
            id: "rt-2",
            name: "Deluxe Day Suite",
            capacity: 2,
            base_hourly_rate: 650,
            min_hours: 2,
            max_hours: 12,
            unit_type: "ROOM",
            total_units: 4,
            bathrooms_count: 1,
            gender_policy: "MIXED",
            is_active: true,
          },
        ],
        bookings: [
          {
            id: "b-1",
            booking_ref: "FS-BK-77491",
            check_in_at: new Date(Date.now() - 4 * 3600000).toISOString(),
            check_out_at: new Date(Date.now()).toISOString(),
            duration_hours: 4,
            status: "COMPLETED",
            total_amount: 1800,
            platform_fee: 180,
            hotel_payout: 1620,
            profiles: { full_name: "Aarav Sharma" },
            room_types: { name: "Executive Work Pod" },
          },
        ],
        reviews: [],
        stats: {
          totalBookingsCount: 14,
          validBookingsCount: 13,
          totalGMV: 24500,
          totalPlatformFee: 2450,
          avgRating: 4.8,
          reviewsCount: 6,
        },
      };

      return <AdminHotelDetailClient initialData={demoData} />;
    }

    notFound();
  }

  // 2. Fetch Room Types
  const { data: roomTypes } = await admin
    .from("room_types")
    .select("*")
    .eq("hotel_id", hotelId)
    .order("base_hourly_rate", { ascending: true });

  // 3. Fetch Recent Bookings
  const { data: bookings } = await admin
    .from("bookings")
    .select(`
      id, booking_ref, check_in_at, check_out_at, duration_hours,
      status, total_amount, platform_fee, hotel_payout, created_at,
      profiles(full_name, phone),
      room_types(name)
    `)
    .eq("hotel_id", hotelId)
    .order("created_at", { ascending: false })
    .limit(10);

  // 4. Fetch Reviews
  const { data: reviews } = await admin
    .from("reviews")
    .select(`
      id, rating, comment, reply, reply_at, is_published, created_at,
      profiles!customer_id(full_name)
    `)
    .eq("hotel_id", hotelId)
    .order("created_at", { ascending: false });

  const allBookings = bookings ?? [];
  const validBookings = allBookings.filter((b: any) => b.status !== "CANCELLED");
  const totalGMV = validBookings.reduce((sum: number, b: any) => sum + (Number(b.total_amount) || 0), 0);
  const totalPlatformFee = validBookings.reduce((sum: number, b: any) => sum + (Number(b.platform_fee) || 0), 0);
  const avgRating =
    reviews && reviews.length > 0
      ? reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length
      : 5.0;

  const initialData = {
    hotel,
    roomTypes: roomTypes ?? [],
    bookings: allBookings,
    reviews: reviews ?? [],
    stats: {
      totalBookingsCount: allBookings.length,
      validBookingsCount: validBookings.length,
      totalGMV,
      totalPlatformFee,
      avgRating: parseFloat(avgRating.toFixed(1)),
      reviewsCount: reviews?.length ?? 0,
    },
  };

  return <AdminHotelDetailClient initialData={initialData} />;
}
