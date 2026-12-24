import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireHotelOwner, verifyHotelAccess, handleAuthError } from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { createServiceClient } from "@/lib/supabase/server";

const PayoutSchema = z.object({
  amount: z.number().positive("Payout amount must be greater than zero").optional(),
  hotel_id: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireHotelOwner();
    const { hotelId, org, orgId } = await getHotelPartnerContext();
    const rawBody = await request.json().catch(() => ({}));
    const parsed = PayoutSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const targetHotelId = parsed.data.hotel_id || hotelId;
    if (!targetHotelId || !orgId) {
      return NextResponse.json({ error: "No active property or organization found" }, { status: 400 });
    }

    await verifyHotelAccess(targetHotelId, ctx);
    const admin = createServiceClient();

    // Compute available net payout balance from DB bookings minus prior payouts
    const [bookingsRes, priorPayoutsRes] = await Promise.all([
      admin
        .from("bookings")
        .select("hotel_payout, total_amount")
        .eq("hotel_id", targetHotelId)
        .in("status", ["CONFIRMED", "CHECKED_IN", "COMPLETED"]),
      admin
        .from("payout_requests")
        .select("amount")
        .eq("hotel_id", targetHotelId)
        .in("status", ["PENDING", "INITIATED", "PROCESSING", "PAID"]),
    ]);

    const commissionRate = Number(org?.commission_rate ?? 0.10);
    const totalEarned = (bookingsRes.data ?? []).reduce((sum, b: any) => {
      const payout = b.hotel_payout !== null && b.hotel_payout !== undefined
        ? Number(b.hotel_payout)
        : Number(b.total_amount ?? 0) * (1 - commissionRate);
      return sum + payout;
    }, 0);
    const alreadyRequested = (priorPayoutsRes.data ?? []).reduce(
      (sum, p: any) => sum + Number(p.amount ?? 0),
      0
    );
    const availableBalance = parseFloat(Math.max(0, totalEarned - alreadyRequested).toFixed(2));

    if (availableBalance <= 0) {
      return NextResponse.json(
        { error: "No available payout balance to transfer." },
        { status: 400 }
      );
    }

    const requestedAmount = parsed.data.amount
      ? Math.min(parsed.data.amount, availableBalance)
      : availableBalance;

    if (parsed.data.amount && parsed.data.amount > availableBalance) {
      return NextResponse.json(
        { error: `Requested amount (₹${parsed.data.amount}) exceeds available balance (₹${availableBalance}).` },
        { status: 422 }
      );
    }

    let registeredBank = "Registered Payout Account";
    if (org?.bank_account_number) {
      registeredBank = `Bank A/C: ••••${String(org.bank_account_number).slice(-4)} (${org.ifsc_code || ""})`;
    } else if (org?.business_reg_number?.includes("BANK:")) {
      const parts = org.business_reg_number.split("|");
      const bank = parts.find((p: string) => p.startsWith("BANK:"))?.replace("BANK:", "");
      const ifsc = parts.find((p: string) => p.startsWith("IFSC:"))?.replace("IFSC:", "");
      registeredBank = `Bank A/C: ••••${bank?.slice(-4) || "0000"} (${ifsc || ""})`;
    }

    const payoutRef = `NEFT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: payoutRow, error: insertErr } = await admin
      .from("payout_requests")
      .insert({
        hotel_id: targetHotelId,
        org_id: orgId,
        amount: requestedAmount,
        status: "INITIATED",
        reference_id: payoutRef,
        requested_by: ctx.user.id,
      })
      .select()
      .single();

    if (insertErr || !payoutRow) {
      return NextResponse.json({ error: insertErr?.message || "Failed to create payout request" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      payoutId: payoutRow.id,
      payoutRef,
      amount: requestedAmount,
      availableBalanceAfter: parseFloat((availableBalance - requestedAmount).toFixed(2)),
      bankAccount: registeredBank,
      status: "INITIATED",
      estimatedCredit: "Within 30 minutes (24/7 IMPS/NEFT Rail)",
      message: `Payout transfer of ₹${requestedAmount.toLocaleString("en-IN")} initiated to ${registeredBank} (Ref: ${payoutRef}).`,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
