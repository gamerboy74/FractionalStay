import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import {
  requireAdmin,
  requireHotelOwner,
  requireHotelStaff,
  verifyHotelAccess,
  handleAuthError,
} from "@/lib/auth/guards";
import { getHotelPartnerContext } from "@/lib/hotel/server-context";

const DEFAULT_PLATFORM_SETTINGS = {
  commission: 10,
  minHours: 1,
  maxHours: 12,
  cleaningBuffer: 30,
  payoutSchedule: "biweekly",
  enableSms: true,
  enableDynamicPricing: true,
  maintenanceMode: false,
  announcement: {
    enabled: true,
    text: "Instant Turnstile Access: Reserve 3+ hours and enjoy complimentary lounge access & priority UV sanitization buffer.",
    linkText: "Explore Stays",
    linkUrl: "/search",
  },
  support: {
    phone: "+91 98200 12345",
    whatsapp: "+91 98200 12345",
    email: "concierge@fractionalstay.com",
    turnstileHotline: "1800-419-STAY",
  },
  footer: {
    tagline:
      "India's premier hourly micro-stay platform. Reserve verified hotel suites, quiet work pods, and airport transit rooms for 1 to 12 hours. Pay strictly for your stay duration.",
    featuredHubs: [
      "Mumbai BKC Hub",
      "Delhi Aerocity T3",
      "Bengaluru Indiranagar",
      "Hyderabad HITEC City",
    ],
  },
};

function mapDbToPlatformSettings(row: any) {
  if (!row) return DEFAULT_PLATFORM_SETTINGS;
  return {
    commission: Number(row.commission ?? 10),
    minHours: Number(row.min_hours ?? 1),
    maxHours: Number(row.max_hours ?? 12),
    cleaningBuffer: Number(row.cleaning_buffer ?? 30),
    payoutSchedule: row.payout_schedule || "biweekly",
    enableSms: Boolean(row.enable_sms ?? true),
    enableDynamicPricing: Boolean(row.enable_dynamic_pricing ?? true),
    maintenanceMode: Boolean(row.maintenance_mode ?? false),
    announcement: row.announcement ?? DEFAULT_PLATFORM_SETTINGS.announcement,
    support: row.support ?? DEFAULT_PLATFORM_SETTINGS.support,
    footer: row.footer ?? DEFAULT_PLATFORM_SETTINGS.footer,
  };
}

const HotelSettingsSchema = z.object({
  type: z.literal("hotel"),
  hotel_id: z.string().uuid().optional(),
  name: z.string().trim().min(2),
  address: z.string().trim().min(2),
  city: z.string().trim().min(1),
  state: z.string().trim().optional().default(""),
  pincode: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  cleaningBuffer: z.union([z.string(), z.number()]).optional().default("30"),
  cancellationPolicy: z.enum(["1_hour", "2_hours", "no_refund"]).optional().default("1_hour"),
  bankAcc: z.string().trim().optional().default(""),
  ifsc: z.string().trim().optional().default(""),
  gstin: z.string().trim().optional().default(""),
});

const PlatformSettingsSchema = z.object({
  type: z.literal("platform").optional(),
  commission: z.number().min(0).max(50).optional(),
  minHours: z.number().int().min(1).max(12).optional(),
  maxHours: z.number().int().min(1).max(24).optional(),
  cleaningBuffer: z.number().int().min(0).max(180).optional(),
  payoutSchedule: z.string().optional(),
  enableSms: z.boolean().optional(),
  enableDynamicPricing: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  announcement: z
    .object({
      enabled: z.boolean(),
      text: z.string(),
      linkText: z.string(),
      linkUrl: z.string(),
    })
    .optional(),
  support: z
    .object({
      phone: z.string(),
      whatsapp: z.string(),
      email: z.string(),
      turnstileHotline: z.string(),
    })
    .optional(),
  footer: z
    .object({
      tagline: z.string(),
      featuredHubs: z.array(z.string()),
    })
    .optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "platform";

  if (type === "hotel") {
    try {
      const ctx = await requireHotelStaff();
      const { hotel, hotelId, org } = await getHotelPartnerContext();
      const targetHotelId = searchParams.get("hotel_id") || hotelId;

      if (!targetHotelId) {
        return NextResponse.json({ error: "No active hotel found" }, { status: 404 });
      }

      await verifyHotelAccess(targetHotelId, ctx);
      const admin = createServiceClient();

      const ownerId = org?.owner_id || ctx.user.id;
      const { data: profile } = await admin
        .from("profiles")
        .select("phone")
        .eq("id", ownerId)
        .maybeSingle();

      let bankAcc = org?.bank_account_number || "";
      let ifsc = org?.ifsc_code || "";
      if (!bankAcc && org?.business_reg_number && org.business_reg_number.includes("BANK:")) {
        const parts = org.business_reg_number.split("|");
        const bankPart = parts.find((p: string) => p.startsWith("BANK:"));
        const ifscPart = parts.find((p: string) => p.startsWith("IFSC:"));
        if (bankPart) bankAcc = bankPart.replace("BANK:", "");
        ifsc = ifscPart ? ifscPart.replace("IFSC:", "") : "";
      }

      let cleaningBuffer = "30";
      if (hotel?.check_in_policy) {
        const match = hotel.check_in_policy.match(/Cleanliness standard:\s*(\d+)\s*mins/i);
        if (match) cleaningBuffer = match[1];
      }

      return NextResponse.json({
        data: {
          hotel_id: targetHotelId,
          name: hotel?.name || "",
          address: hotel?.address || "",
          city: hotel?.city || "",
          state: hotel?.state || "",
          pincode: hotel?.pincode || "",
          phone: profile?.phone || "",
          cleaningBuffer,
          cancellationPolicy: hotel?.cancellation_policy || "1_hour",
          bankAcc,
          ifsc,
          gstin: org?.gstin || "",
        },
      });
    } catch (err) {
      return handleAuthError(err);
    }
  }

  const admin = createServiceClient();
  const { data: row } = await admin
    .from("platform_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();
  const settings = mapDbToPlatformSettings(row);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user?.app_metadata?.fs_role === "SUPER_ADMIN") {
    return NextResponse.json({ data: settings });
  }

  return NextResponse.json({
    data: {
      minHours: settings.minHours,
      maxHours: settings.maxHours,
      cleaningBuffer: settings.cleaningBuffer,
      maintenanceMode: settings.maintenanceMode,
      announcement: settings.announcement,
      support: settings.support,
      footer: settings.footer,
    },
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  if (body.type === "hotel") {
    try {
      const ctx = await requireHotelOwner();
      const parsed = HotelSettingsSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten() },
          { status: 422 }
        );
      }

      const { hotelId, orgId } = await getHotelPartnerContext();
      const targetHotelId = parsed.data.hotel_id || hotelId;
      if (!targetHotelId) {
        return NextResponse.json({ error: "hotel_id is required" }, { status: 400 });
      }

      await verifyHotelAccess(targetHotelId, ctx);
      const admin = createServiceClient();

      const { error: hotelErr } = await admin
        .from("hotels")
        .update({
          name: parsed.data.name,
          address: parsed.data.address,
          city: parsed.data.city,
          state: parsed.data.state,
          pincode: parsed.data.pincode,
          cancellation_policy: parsed.data.cancellationPolicy,
          check_in_policy: `30-min UV Buffer | Cleanliness standard: ${parsed.data.cleaningBuffer} mins`,
          updated_at: new Date().toISOString(),
        })
        .eq("id", targetHotelId);

      if (hotelErr) {
        return NextResponse.json({ error: hotelErr.message }, { status: 500 });
      }

      if (orgId) {
        const orgUpdate: Record<string, any> = {};
        if (parsed.data.gstin) orgUpdate.gstin = parsed.data.gstin;
        if (parsed.data.bankAcc) orgUpdate.bank_account_number = parsed.data.bankAcc;
        if (parsed.data.ifsc) orgUpdate.ifsc_code = parsed.data.ifsc;
        if (parsed.data.bankAcc && parsed.data.ifsc) {
          orgUpdate.business_reg_number = `BANK:${parsed.data.bankAcc}|IFSC:${parsed.data.ifsc}`;
        }

        if (Object.keys(orgUpdate).length > 0) {
          const { error: orgErr } = await admin
            .from("organizations")
            .update(orgUpdate)
            .eq("id", orgId);
          if (orgErr) {
            return NextResponse.json({ error: orgErr.message }, { status: 500 });
          }
        }
      }

      if (parsed.data.phone) {
        await admin
          .from("profiles")
          .update({ phone: parsed.data.phone })
          .eq("id", ctx.user.id);
      }

      return NextResponse.json({
        success: true,
        message: "Hotel configuration updated and persisted successfully!",
        saved_at: new Date().toISOString(),
        data: parsed.data,
      });
    } catch (err) {
      return handleAuthError(err);
    }
  }

  try {
    await requireAdmin();
    const parsed = PlatformSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 422 }
      );
    }

    const admin = createServiceClient();
    const updates: Record<string, any> = {
      id: "default",
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.commission !== undefined) updates.commission = parsed.data.commission;
    if (parsed.data.minHours !== undefined) updates.min_hours = parsed.data.minHours;
    if (parsed.data.maxHours !== undefined) updates.max_hours = parsed.data.maxHours;
    if (parsed.data.cleaningBuffer !== undefined) updates.cleaning_buffer = parsed.data.cleaningBuffer;
    if (parsed.data.payoutSchedule !== undefined) updates.payout_schedule = parsed.data.payoutSchedule;
    if (parsed.data.enableSms !== undefined) updates.enable_sms = parsed.data.enableSms;
    if (parsed.data.enableDynamicPricing !== undefined) updates.enable_dynamic_pricing = parsed.data.enableDynamicPricing;
    if (parsed.data.maintenanceMode !== undefined) updates.maintenance_mode = parsed.data.maintenanceMode;
    if (parsed.data.announcement !== undefined) updates.announcement = parsed.data.announcement;
    if (parsed.data.support !== undefined) updates.support = parsed.data.support;
    if (parsed.data.footer !== undefined) updates.footer = parsed.data.footer;

    const { data: savedRow, error } = await admin
      .from("platform_settings")
      .upsert(updates, { onConflict: "id" })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: mapDbToPlatformSettings(savedRow),
      saved_at: savedRow.updated_at,
    });
  } catch (err) {
    return handleAuthError(err);
  }
}
