import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, handleAuthError } from "@/lib/auth/guards";
import { fetchHotelRankingConfig, saveHotelRankingConfig } from "@/lib/hotel/ranking-store";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    const { hotelId } = await params;
    await requireAdmin();
    const admin = createServiceClient();

    // 1. Fetch Hotel Details with Organization and Owner Profile
    const { data: hotel, error: hotelError } = await admin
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
      .single();

    if (hotelError || !hotel) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    // 2. Fetch Room Types for this hotel
    const { data: roomTypes } = await admin
      .from("room_types")
      .select("*")
      .eq("hotel_id", hotelId)
      .order("base_hourly_rate", { ascending: true });

    // 3. Fetch Bookings summary and recent 10 bookings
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

    // Calculate aggregated stats
    const allBookings = bookings ?? [];
    const validBookings = allBookings.filter((b: any) => ["CONFIRMED", "CHECKED_IN", "COMPLETED"].includes(b.status));
    const totalGMV = validBookings.reduce((sum: number, b: any) => sum + (Number(b.total_amount) || 0), 0);
    const totalPlatformFee = validBookings.reduce((sum: number, b: any) => sum + (Number(b.platform_fee) || 0), 0);
    const avgRating =
      reviews && reviews.length > 0
        ? (reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : null;

    const rankingConfig = await fetchHotelRankingConfig(hotelId);

    return NextResponse.json({
      success: true,
      data: {
        hotel: {
          ...hotel,
          ranking_config: rankingConfig,
        },
        roomTypes: roomTypes ?? [],
        bookings: allBookings,
        reviews: reviews ?? [],
        stats: {
          totalBookingsCount: allBookings.length,
          validBookingsCount: validBookings.length,
          totalGMV,
          totalPlatformFee,
          avgRating: avgRating ? parseFloat(avgRating) : 5.0,
          reviewsCount: reviews?.length ?? 0,
        },
      },
    });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/hotels/[hotelId] GET] Exception:", err);
    return NextResponse.json({ error: "Failed to fetch property details" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ hotelId: string }> }
) {
  try {
    const { hotelId } = await params;
    await requireAdmin();
    const admin = createServiceClient();
    const body = await request.json().catch(() => null);

    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    // 1. If commission rate is provided, update organization commission rate
    if (body.commission_rate !== undefined) {
      const rate = Number(body.commission_rate);
      if (isNaN(rate) || rate < 0 || rate > 1) {
        return NextResponse.json(
          { error: "Commission rate must be a valid decimal between 0 and 1 (e.g. 0.10 for 10%)" },
          { status: 422 }
        );
      }

      // Fetch org_id
      const { data: hotel } = await admin
        .from("hotels")
        .select("org_id")
        .eq("id", hotelId)
        .single();

      if (hotel?.org_id) {
        await admin
          .from("organizations")
          .update({ commission_rate: rate })
          .eq("id", hotel.org_id);
      }
    }

    // 2. Update hotel fields
    const hotelUpdates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.verification_status !== undefined) {
      hotelUpdates.verification_status = body.verification_status;
      if (body.verification_status === "APPROVED") {
        hotelUpdates.is_active = true;
        hotelUpdates.approved_at = new Date().toISOString();
      } else if (["REJECTED", "SUSPENDED", "CHANGES_REQUESTED"].includes(body.verification_status)) {
        hotelUpdates.is_active = false;
      }
    }

    if (body.is_active !== undefined) {
      hotelUpdates.is_active = Boolean(body.is_active);
    }

    if (body.admin_notes !== undefined) {
      hotelUpdates.admin_notes = body.admin_notes;
    }

    if (body.star_rating !== undefined) {
      hotelUpdates.star_rating = Number(body.star_rating);
    }

    if (body.category !== undefined) {
      hotelUpdates.category = body.category;
    }

    const { data: updatedHotel, error: updateError } = await admin
      .from("hotels")
      .update(hotelUpdates)
      .eq("id", hotelId)
      .select()
      .single();

    if (updateError) {
      console.error("[api/admin/hotels/[hotelId] PATCH] DB error:", updateError.message);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (body.ranking_multiplier !== undefined || body.is_pinned_city !== undefined || body.badge_label !== undefined) {
      await saveHotelRankingConfig(hotelId, {
        rankingMultiplier: body.ranking_multiplier !== undefined ? Number(body.ranking_multiplier) : undefined,
        isPinnedCity: body.is_pinned_city !== undefined ? Boolean(body.is_pinned_city) : undefined,
        badgeLabel: body.badge_label !== undefined ? String(body.badge_label) : undefined,
      });
    }

    const updatedRankingConfig = await fetchHotelRankingConfig(hotelId);

    return NextResponse.json({
      success: true,
      hotel: {
        ...updatedHotel,
        ranking_config: updatedRankingConfig,
      },
      commission_rate: body.commission_rate,
      ranking_config: updatedRankingConfig,
    });
  } catch (err: any) {
    if (err.statusCode) return handleAuthError(err);
    console.error("[api/admin/hotels/[hotelId] PATCH] Exception:", err);
    return NextResponse.json({ error: "Failed to update property" }, { status: 500 });
  }
}
