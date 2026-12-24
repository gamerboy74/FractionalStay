import { HotelDashboardClient } from "./hotel-dashboard-client";

export const metadata = {
  title: "Hotel Partner Dashboard – FractionalStay",
  description: "Real-time occupancy, revenue realization, and live arrival board.",
};

// All data fetching is now handled client-side via TanStack Query
// (useHotelDashboard hook — auto-refresh every 60s, skeleton loaders, real DB)
export default function HotelDashboardPage() {
  return <HotelDashboardClient />;
}
