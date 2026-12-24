import { HotelBookingsClient } from "./hotel-bookings-client";

export const metadata = {
  title: "Bookings & Check-ins – FractionalStay Partner",
  description: "Live hourly booking ledger, guest turnaround, and check-in/out management.",
};

export default function HotelBookingsPage() {
  return <HotelBookingsClient />;
}
