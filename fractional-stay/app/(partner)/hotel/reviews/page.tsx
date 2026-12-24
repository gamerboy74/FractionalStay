import { HotelReviewsClient } from "./hotel-reviews-client";

export const metadata = {
  title: "Guest Reviews & Feedback – FractionalStay Partner",
  description: "Monitor guest ratings, UV cleanliness scores, and publish host replies.",
};

export default function HotelReviewsPage() {
  return <HotelReviewsClient />;
}
