import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelStaff, requireHotelOwner, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const UpdateHostProfileSchema = z.object({
  hostName:     z.string().trim().min(2),
  businessName: z.string().trim().min(2),
  bio:          z.string().trim().min(5),
  phone:        z.string().trim().min(7),
  email:        z.string().email().optional().or(z.literal("")),
  gstin:        z.string().trim().optional().or(z.literal("")),
});

export async function GET() {
  try {
    const ctx = await requireHotelStaff();
    const { user, hotel, hotelId, org } = await getHotelPartnerContext();
    const admin = createServiceClient();

    const hostUserId = org?.owner_id || user?.id || ctx.user.id;
    const { data: profile } = await admin
      .from("profiles")
      .select("id, full_name, phone, role, id_verified, avatar_url")
      .eq("id", hostUserId)
      .maybeSingle();

    let completedStays = 0;
    let reviewsList: any[] = [];
    let reviewsCount = 0;

    if (hotelId) {
      await verifyHotelAccess(hotelId, ctx);
      const [bookingsRes, reviewsRes] = await Promise.all([
        admin
          .from("bookings")
          .select("id, status", { count: "exact" })
          .eq("hotel_id", hotelId),
        admin
          .from("reviews")
          .select("rating", { count: "exact" })
          .eq("hotel_id", hotelId)
          .eq("is_published", true),
      ]);

      completedStays = bookingsRes.data?.filter((b: any) => b.status === "COMPLETED").length ?? 0;
      reviewsList = reviewsRes.data ?? [];
      reviewsCount = reviewsRes.count ?? reviewsList.length;
    }

    const avgRating = reviewsList.length > 0
      ? Number((reviewsList.reduce((s: number, r: any) => s + r.rating, 0) / reviewsList.length).toFixed(2))
      : null;

    const effectiveRating = avgRating ?? (hotel?.star_rating ?? 5.0);
    const superhostRank =
      effectiveRating >= 4.8 && completedStays >= 1
        ? `Superhost · Top partner in ${hotel?.city || "Mumbai"}`
        : `Verified Host · ${hotel?.city || "Mumbai"}`;

    const hostProfile = {
      hostId:       hostUserId,
      hotelId:      hotel?.id || hotelId,
      hostName:     profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "",
      email:        user?.email || "",
      phone:        profile?.phone || "",
      avatarUrl:    profile?.avatar_url || "",
      id_verified:  Boolean(profile?.id_verified ?? false),
      businessName: org?.name || hotel?.name || "",
      gstin:        org?.gstin || "",
      hotelName:    hotel?.name || "",
      city:         hotel?.city || "",
      bio:          hotel?.description || "",
      category:     hotel?.category || "hotel",
      isLive:       Boolean(hotel?.is_active ?? false),
      approvedAt:   hotel?.approved_at || null,
      verificationStatus: (hotel?.verification_status || (hotel?.approved_at ? "APPROVED" : "PENDING_VERIFICATION")) as any,
      adminNotes:   hotel?.admin_notes || null,
      staysCompleted:    completedStays,
      rating:            effectiveRating,
      reviewsCount,
      responseRate:      "< 15 min",
      uvBufferAdherence: "100%",
      superhostRank,
    };

    return NextResponse.json({ success: true, data: hostProfile });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

    const parsed = UpdateHostProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
    }

    const { hostName, businessName, bio, phone, gstin } = parsed.data;
    const { hotelId, orgId } = await getHotelPartnerContext();
    const admin = createServiceClient();

    if (hotelId) {
      await verifyHotelAccess(hotelId, ctx);
    }

    const results = await Promise.all([
      admin
        .from("profiles")
        .update({ full_name: hostName, phone, updated_at: new Date().toISOString() })
        .eq("id", ctx.user.id),
      orgId
        ? admin
            .from("organizations")
            .update({ name: businessName, gstin: gstin || null })
            .eq("id", orgId)
            .eq("owner_id", ctx.user.id)
        : Promise.resolve({ error: null }),
      hotelId
        ? admin
            .from("hotels")
            .update({ description: bio, updated_at: new Date().toISOString() })
            .eq("id", hotelId)
        : Promise.resolve({ error: null }),
    ]);

    const firstErr = results.find((r: any) => r?.error)?.error;
    if (firstErr) {
      return NextResponse.json({ error: firstErr.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
