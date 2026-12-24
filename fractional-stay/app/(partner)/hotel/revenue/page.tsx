import { HotelRevenueClient } from "./hotel-revenue-client";

export const metadata = {
  title: "Revenue & Earnings – FractionalStay Partner",
  description: "Financial analytics, hourly RevPAH, bank settlements, and instant payouts.",
};

export default function HotelRevenuePage() {
  return <HotelRevenueClient />;
}
