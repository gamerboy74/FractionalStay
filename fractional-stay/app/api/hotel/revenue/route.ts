import { NextResponse } from "next/server";
import { requireHotelStaff, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const REVENUE_STATUSES = new Set(["CONFIRMED", "CHECKED_IN", "COMPLETED"]);

export async function GET() {
  try {
    const ctx = await requireHotelStaff();
    const { hotelId, org } = await getHotelPartnerContext();

    if (!hotelId) {
      return NextResponse.json({
        success: true,
        data: {
          totalRevenue: 0,
          monthlyRevenue: 0,
          avgHourlyRate: 0,
          avgDuration: 0,
          occupancyRate: 0,
          chartData: [],
          settlements: [],
          bankAccount: "Direct Bank Transfer",
        },
      });
    }

    await verifyHotelAccess(hotelId, ctx);
    const admin = createServiceClient();
    const commissionRate = Number(org?.commission_rate ?? 0.10);

    const [bookingsRes, roomsRes] = await Promise.all([
      admin
        .from("bookings")
        .select("id, total_amount, hotel_payout, platform_fee, status, duration_hours, base_hourly_rate, check_in_at, created_at")
        .eq("hotel_id", hotelId)
        .in("status", ["CONFIRMED", "CHECKED_IN", "COMPLETED"])
        .order("created_at", { ascending: false })
        .limit(1000),
      admin
        .from("rooms")
        .select("id, status")
        .eq("hotel_id", hotelId),
    ]);

    if (bookingsRes.error) {
      return NextResponse.json({ error: bookingsRes.error.message }, { status: 500 });
    }

    const validBookings = (bookingsRes.data || []).filter((b) => REVENUE_STATUSES.has(b.status));
    const rooms = roomsRes.data || [];

    const payoutOf = (b: any) => {
      if (b.hotel_payout !== null && b.hotel_payout !== undefined) return Number(b.hotel_payout);
      return Number(b.total_amount ?? 0) * (1 - commissionRate);
    };

    const totalRevenue = Math.round(validBookings.reduce((sum, b) => sum + payoutOf(b), 0));

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const monthlyBookings = validBookings.filter((b) => (b.created_at || b.check_in_at) >= thirtyDaysAgo);
    const monthlyRevenue = Math.round(monthlyBookings.reduce((sum, b) => sum + payoutOf(b), 0));
    const monthlyGross = Math.round(monthlyBookings.reduce((sum, b) => sum + Number(b.total_amount ?? 0), 0));
    const monthlyFee = Math.round(
      monthlyBookings.reduce(
        (sum, b) =>
          sum +
          (b.platform_fee !== null && b.platform_fee !== undefined
            ? Number(b.platform_fee)
            : Number(b.total_amount ?? 0) * commissionRate),
        0
      )
    );

    const avgRate =
      validBookings.length > 0
        ? Math.round(validBookings.reduce((sum, b) => sum + Number(b.base_hourly_rate || 0), 0) / validBookings.length)
        : 0;

    const avgDuration =
      validBookings.length > 0
        ? Number((validBookings.reduce((sum, b) => sum + Number(b.duration_hours || 0), 0) / validBookings.length).toFixed(1))
        : 0;

    const occupiedCount = rooms.filter((r) => r.status === "occupied").length;
    const occupancyRate = rooms.length > 0 ? Math.round((occupiedCount / rooms.length) * 100) : 0;

    const chartData = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(Date.now() - (13 - i) * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });

      const dayBookings = validBookings.filter(
        (b) => b.created_at?.startsWith(dateStr) || b.check_in_at?.startsWith(dateStr)
      );
      const dayRev = dayBookings.reduce((s, b) => s + payoutOf(b), 0);
      const dayHours = dayBookings.reduce((s, b) => s + Number(b.duration_hours || 0), 0);

      return {
        date: dayLabel,
        revenue: Math.round(dayRev),
        hours: dayHours,
      };
    });

    const settlements = [];
    if (monthlyRevenue > 0) {
      settlements.push({
        id: `set-curr-${hotelId.slice(0, 4)}`,
        period: "Current Cycle (Live)",
        gross_sales: monthlyGross,
        platform_fee: monthlyFee,
        net_payout: monthlyRevenue,
        status: "PENDING",
        bank_ref: "Auto-Settling to Registered Bank",
      });
    }

    const bankAccount = org?.gstin
      ? `GST: ${org.gstin}`
      : org?.name
      ? `${org.name} Settlement Account`
      : "Direct Bank Transfer";

    return NextResponse.json({
      success: true,
      data: {
        totalRevenue,
        monthlyRevenue,
        avgHourlyRate: avgRate,
        avgDuration,
        occupancyRate,
        chartData,
        settlements,
        bankAccount,
      },
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
