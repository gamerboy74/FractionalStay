import type { PriceBreakdown } from "@/types";

interface PricingInput {
  base_hourly_rate: number;
  duration_hours: number;
  addon_total: number;
  discount_percentage?: number;
  flat_discount_amount?: number;
  commission_rate?: number;
}

export interface PromoEvaluation {
  valid: boolean;
  code: string;
  discountAmount: number;
  label?: string;
  error?: string;
}

export function evaluatePromoCode(
  rawCode: string | null | undefined,
  grossAmount: number,
  durationHours: number
): PromoEvaluation {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) return { valid: false, code: "", discountAmount: 0 };

  if (code === "TRANSIT20") {
    if (durationHours < 4) {
      return { valid: false, code, discountAmount: 0, error: "TRANSIT20 requires a 4+ hour stay." };
    }
    return { valid: true, code, discountAmount: Math.min(300, grossAmount), label: "Flat ₹300 OFF" };
  }
  if (code === "WORKSPRINT") {
    return {
      valid: true,
      code,
      discountAmount: parseFloat((grossAmount * 0.25).toFixed(2)),
      label: "25% OFF",
    };
  }
  if (code === "EXAMREST") {
    return { valid: true, code, discountAmount: Math.min(150, grossAmount), label: "Flat ₹150 OFF" };
  }
  if (code === "DAYBREAK") {
    return {
      valid: true,
      code,
      discountAmount: parseFloat((grossAmount * 0.20).toFixed(2)),
      label: "20% OFF",
    };
  }

  return { valid: false, code, discountAmount: 0, error: "Invalid or expired promo code." };
}

/** Pure server-side pricing engine. Never trust client-side totals. */
export function calculatePrice(input: PricingInput): PriceBreakdown {
  const {
    base_hourly_rate,
    duration_hours,
    addon_total,
    discount_percentage = 0,
    flat_discount_amount = 0,
    commission_rate = 0.10,
  } = input;

  const room_subtotal = parseFloat((base_hourly_rate * duration_hours).toFixed(2));
  const gross = room_subtotal + addon_total;
  const rawDiscount = flat_discount_amount > 0
    ? flat_discount_amount
    : gross * (discount_percentage / 100);
  const discount_amount = parseFloat(Math.min(gross, Math.max(0, rawDiscount)).toFixed(2));
  const taxable = Math.max(0, gross - discount_amount);
  const platform_fee = parseFloat((taxable * commission_rate).toFixed(2));
  const hotel_payout = parseFloat((taxable - platform_fee).toFixed(2));
  const total_amount = parseFloat(taxable.toFixed(2));

  return {
    base_hourly_rate,
    room_subtotal,
    addon_total,
    discount_amount,
    platform_fee,
    hotel_payout,
    total_amount,
    duration_hours,
  };
}

/** Get effective hourly rate accounting for pricing rules */
export function getEffectiveRate(
  baseRate: number,
  checkInHour: number,
  checkOutHour: number,
  rules: { hour_start: number; hour_end: number; multiplier: number | null; flat_rate_override: number | null }[]
): number {
  const applicable = rules.find((r) => {
    if (checkOutHour > checkInHour) {
      return r.hour_start <= checkInHour && r.hour_end >= checkOutHour;
    }
    return r.hour_start <= checkInHour && checkInHour < r.hour_end;
  });
  if (!applicable) return baseRate;
  if (applicable.flat_rate_override != null) return Number(applicable.flat_rate_override);
  if (applicable.multiplier != null) return parseFloat((baseRate * Number(applicable.multiplier)).toFixed(2));
  return baseRate;
}
