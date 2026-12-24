import { HotelScannerClient } from "./hotel-scanner-client";

export const metadata = {
  title: "Turnstile QR Scanner & Gate Access – FractionalStay Partner",
  description: "Live optical QR scan terminal for hotel lobby turnstiles and keyless suite locks.",
};

export default function HotelScannerPage() {
  return <HotelScannerClient />;
}
