import { createClient, createServiceClient } from "@/lib/supabase/server";
import { AdminBookingsClient, type AdminBookingItem } from "./admin-bookings-client";

export const metadata = {
  title: "Bookings Management & Disputes – FractionalStay Admin",
  description: "Live monitoring, operational overrides, and dispute resolutions for all microstays.",
};

export default async function AdminBookingsPage() {
  const admin = createServiceClient();

  const { data: bookings } = await admin
    .from("bookings")
    .select(`
      id, booking_ref, check_in_at, check_out_at, duration_hours, status,
      total_amount, platform_fee, hotel_payout, payment_method, payment_intent_id,
      cancelled_at, cancellation_reason, refund_amount, refund_id,
      created_at, hotel_id, customer_id,
      hotels(id, name, city),
      room_types(name),
      profiles!customer_id(full_name, phone)
    `)
    .order("created_at", { ascending: false })
    .limit(100);

  const items: AdminBookingItem[] = (bookings ?? []).map((b: any) => ({
    id: b.id,
    booking_ref: b.booking_ref,
    hotel_id: b.hotel_id,
    hotel_name: b.hotels?.name ?? "Partner Property",
    hotel_city: b.hotels?.city ?? "",
    room_type_name: b.room_types?.name ?? "Room",
    customer_id: b.customer_id,
    customer_name: b.profiles?.full_name ?? "Verified Guest",
    customer_phone: b.profiles?.phone ?? "-",
    check_in_at: b.check_in_at,
    check_out_at: b.check_out_at,
    duration_hours: Number(b.duration_hours),
    status: b.status,
    total_amount: Number(b.total_amount) || 0,
    platform_fee: Number(b.platform_fee) || 0,
    hotel_payout: Number(b.hotel_payout) || 0,
    payment_method: b.payment_method || "Online",
    payment_intent_id: b.payment_intent_id,
    cancelled_at: b.cancelled_at,
    cancellation_reason: b.cancellation_reason,
    refund_amount: b.refund_amount,
    created_at: b.created_at,
  }));

  return <AdminBookingsClient initialBookings={items} />;
}
