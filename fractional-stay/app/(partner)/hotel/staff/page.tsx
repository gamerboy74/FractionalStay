import { createClient } from "@/lib/supabase/server";
import { HotelStaffClient } from "./hotel-staff-client";

export const metadata = {
  title: "Staff & Operations Roster – FractionalStay Partner",
  description: "Manage hotel reception operators, housekeeping turnaround teams, and QR turnstile key permissions.",
};

export default async function HotelStaffPage() {
  return <HotelStaffClient />;
}
