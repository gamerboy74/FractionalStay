import { getHotelPartnerContext } from "@/lib/hotel/server-context";
import { HotelRoomsClient, type HotelRoomItem, type HotelRoomTypeItem } from "./hotel-rooms-client";

export const metadata = {
  title: "Rooms & Inventory – FractionalStay Partner",
  description: "Live room inventory, turnaround status, and dynamic hourly pricing management.",
};

export default async function HotelRoomsPage() {
  const { supabase, hotelId } = await getHotelPartnerContext();

  let rooms: HotelRoomItem[] = [];
  let roomTypes: HotelRoomTypeItem[] = [];

  try {
    const [rRes, rtRes] = await Promise.all([
      supabase
        .from("rooms")
        .select("id, room_number, floor, status, room_type_id, room_types(name)")
        .eq("hotel_id", hotelId)
        .order("floor", { ascending: true })
        .order("room_number", { ascending: true }),
      supabase
        .from("room_types")
        .select("id, name, capacity, base_hourly_rate, min_hours, max_hours")
        .eq("hotel_id", hotelId)
        .eq("is_active", true),
    ]);

    if (rRes.data && rRes.data.length > 0) {
      rooms = rRes.data.map((r: any) => ({
        id: r.id,
        room_number: r.room_number,
        floor: r.floor ?? 1,
        room_type_id: r.room_type_id,
        room_type_name: r.room_types?.name ?? "Room",
        status: r.status,
      }));
    }

    if (rtRes.data && rtRes.data.length > 0) {
      roomTypes = rtRes.data.map((rt: any) => ({
        id: rt.id,
        name: rt.name,
        capacity: rt.capacity,
        base_hourly_rate: Number(rt.base_hourly_rate),
        min_hours: rt.min_hours,
        max_hours: rt.max_hours,
        total_rooms: rooms.filter((r) => r.room_type_id === rt.id).length,
      }));
    }
  } catch (err) {
    console.warn("[HotelRoomsPage] Data fetch notice:", err);
  }

  return (
    <HotelRoomsClient
      initialRooms={rooms}
      initialRoomTypes={roomTypes}
      hotelId={hotelId}
    />
  );
}
