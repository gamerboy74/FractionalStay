import { createServiceClient } from "@/lib/supabase/server";
import { calculatePrice, evaluatePromoCode, getEffectiveRate } from "@/lib/pricing";

export interface CreateBookingInput {
  userId: string;
  hotel_id: string;
  room_type_id: string;
  check_in_at: string;
  check_out_at: string;
  duration_hours: number;
  guests_count: number;
  payment_method: string;
  addon_ids: string[];
  promo_code?: string | null;
  notes?: string | null;
}

export interface CreateBookingError {
  ok: false;
  status: number;
  error: string;
}

export interface CreateBookingSuccess {
  ok: true;
  booking: any;
  price: ReturnType<typeof calculatePrice>;
}

export async function createAtomicBooking(
  input: CreateBookingInput
): Promise<CreateBookingSuccess | CreateBookingError> {
  const {
    userId,
    hotel_id,
    room_type_id,
    check_in_at,
    check_out_at,
    duration_hours,
    guests_count,
    payment_method,
    addon_ids,
    promo_code,
    notes,
  } = input;

  // 1. Validate temporal invariants
  const checkInDate = new Date(check_in_at);
  const checkOutDate = new Date(check_out_at);
  if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
    return { ok: false, status: 422, error: "Invalid check-in or check-out timestamp." };
  }
  if (checkOutDate.getTime() <= checkInDate.getTime()) {
    return { ok: false, status: 422, error: "Check-out time must be after check-in time." };
  }
  if (checkInDate.getTime() < Date.now() - 15 * 60 * 1000) {
    return { ok: false, status: 422, error: "Check-in time cannot be in the past." };
  }

  const actualHours = (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
  if (Math.abs(actualHours - duration_hours) > 0.1) {
    return {
      ok: false,
      status: 422,
      error: "duration_hours does not match the check-in and check-out time window.",
    };
  }

  const admin = createServiceClient();

  // 2. Fetch hotel (with org commission_rate) and room type belonging strictly to that hotel
  const [hotelRes, roomTypeRes, rulesRes] = await Promise.all([
    admin
      .from("hotels")
      .select("id, name, address, city, images, is_active, approved_at, verification_status, is_paused_today, organizations(commission_rate)")
      .eq("id", hotel_id)
      .maybeSingle(),
    admin
      .from("room_types")
      .select("id, hotel_id, name, base_hourly_rate, images, min_hours, max_hours, capacity, is_active")
      .eq("id", room_type_id)
      .eq("hotel_id", hotel_id)
      .eq("is_active", true)
      .maybeSingle(),
    admin
      .from("pricing_rules")
      .select("hour_start, hour_end, multiplier, flat_rate_override")
      .eq("room_type_id", room_type_id),
  ]);

  const hotel = hotelRes.data;
  if (!hotel) {
    return { ok: false, status: 404, error: "Hotel not found" };
  }
  if (!hotel.is_active || !hotel.approved_at || (hotel.verification_status && hotel.verification_status !== "APPROVED")) {
    return { ok: false, status: 409, error: "This property is not currently accepting bookings." };
  }
  if (hotel.is_paused_today) {
    return { ok: false, status: 409, error: "This property has paused bookings for today." };
  }

  const roomType = roomTypeRes.data;
  if (!roomType) {
    return { ok: false, status: 404, error: "Room category not found for this property" };
  }

  const minHours = Number(roomType.min_hours ?? 1);
  const maxHours = Number(roomType.max_hours ?? 24);
  const capacity = Number(roomType.capacity ?? 2);

  if (duration_hours < minHours || duration_hours > maxHours) {
    return {
      ok: false,
      status: 422,
      error: `Stay duration must be between ${minHours} and ${maxHours} hours for this room.`,
    };
  }
  if (guests_count > capacity) {
    return {
      ok: false,
      status: 422,
      error: `Guest count (${guests_count}) exceeds room capacity (${capacity}).`,
    };
  }

  // 3. Apply pricing rules + addons strictly belonging to this hotel
  const checkInHour = checkInDate.getHours();
  const checkOutHour = checkOutDate.getHours() || 24;
  const effectiveRate = getEffectiveRate(
    Number(roomType.base_hourly_rate),
    checkInHour,
    checkOutHour,
    (rulesRes.data ?? []) as any[]
  );

  let addonTotal = 0;
  let selectedAddons: any[] = [];
  if (addon_ids.length > 0) {
    const { data: addons } = await admin
      .from("addons")
      .select("id, name, price")
      .in("id", addon_ids)
      .eq("hotel_id", hotel_id)
      .eq("is_active", true);

    if (addons && addons.length > 0) {
      selectedAddons = addons;
      addonTotal = addons.reduce((sum, a) => sum + Number(a.price), 0);
    }
  }

  // 4. Evaluate promo code & server-side pricing using organization's commission_rate
  const orgCommission = Number((hotel.organizations as any)?.commission_rate);
  const commissionRate = !isNaN(orgCommission) && orgCommission >= 0 ? orgCommission : 0.10;
  const gross = parseFloat((effectiveRate * duration_hours).toFixed(2)) + addonTotal;
  const promo = evaluatePromoCode(promo_code, gross, duration_hours);
  if (promo_code && promo_code.trim() && !promo.valid) {
    return { ok: false, status: 422, error: promo.error || "Invalid promo code." };
  }

  const price = calculatePrice({
    base_hourly_rate: effectiveRate,
    duration_hours,
    addon_total: addonTotal,
    flat_discount_amount: promo.discountAmount,
    commission_rate: commissionRate,
  });

  // 5. Acquire an available room atomically via DB RPC (FOR UPDATE SKIP LOCKED + 30-min UV buffer)
  let allocatedRoomId: string | null = null;
  const rpcRes = await admin.rpc("acquire_available_room", {
    p_room_type_id: room_type_id,
    p_check_in_at: check_in_at,
    p_check_out_at: check_out_at,
    p_buffer_minutes: 30,
  });

  if (rpcRes.error) {
    // Fallback to 3-arg signature if migration 008 hasn't been executed yet
    const fallbackRpc = await admin.rpc("acquire_available_room", {
      p_room_type_id: room_type_id,
      p_check_in_at: check_in_at,
      p_check_out_at: check_out_at,
    });
    if (fallbackRpc.error) {
      return { ok: false, status: 500, error: fallbackRpc.error.message };
    }
    allocatedRoomId = fallbackRpc.data as string | null;
  } else {
    allocatedRoomId = rpcRes.data as string | null;
  }

  if (!allocatedRoomId) {
    return {
      ok: false,
      status: 409,
      error: "All rooms in this category are reserved or in 30-min UV sanitization buffer for this slot.",
    };
  }

  const { data: allocatedRoom } = await admin
    .from("rooms")
    .select("id, room_number, floor")
    .eq("id", allocatedRoomId)
    .maybeSingle();

  const cityPrefix = (hotel.city || "COR").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "FSY";
  const bookingRef = `FS-${cityPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;

  const bookingPayload = {
    booking_ref: bookingRef,
    room_id: allocatedRoomId,
    room_type_id,
    hotel_id,
    customer_id: userId,
    check_in_at,
    check_out_at,
    duration_hours,
    guests_count,
    status: "CONFIRMED" as const,
    base_hourly_rate: effectiveRate,
    room_subtotal: price.room_subtotal,
    addon_total: price.addon_total,
    discount_amount: price.discount_amount,
    platform_fee: price.platform_fee,
    hotel_payout: price.hotel_payout,
    total_amount: price.total_amount,
    currency: "INR",
    payment_method,
    paid_at: payment_method === "hotel" ? null : new Date().toISOString(),
    notes: notes || null,
  };

  const { data: dbBooking, error: dbErr } = await admin
    .from("bookings")
    .insert(bookingPayload)
    .select()
    .single();

  if (dbErr || !dbBooking) {
    if (dbErr?.code === "23P01") {
      return {
        ok: false,
        status: 409,
        error: "That room was just reserved by another guest. Please select another slot.",
      };
    }
    return { ok: false, status: 500, error: dbErr?.message || "Failed to create booking" };
  }

  if (selectedAddons.length > 0) {
    const addonsPayload = selectedAddons.map((a) => ({
      booking_id: dbBooking.id,
      addon_id: a.id,
      quantity: 1,
      unit_price: Number(a.price),
    }));
    await admin.from("booking_addons").insert(addonsPayload);
  }

  return {
    ok: true,
    booking: {
      ...dbBooking,
      hotel: {
        id: hotel.id,
        name: hotel.name,
        address: hotel.address,
        city: hotel.city,
        images: hotel.images ?? [],
      },
      room_type: {
        name: roomType.name,
        images: roomType.images ?? [],
      },
      room: {
        room_number: allocatedRoom?.room_number ?? "Assigned",
        floor: allocatedRoom?.floor ?? 1,
      },
    },
    price,
  };
}
