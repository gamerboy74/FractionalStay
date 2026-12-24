import { createClient, createServiceClient } from "@/lib/supabase/server";
import { AdminReviewsClient, type AdminReviewItem } from "./admin-reviews-client";

export const metadata = {
  title: "Reviews Moderation – FractionalStay Super Admin",
  description: "Audit platform guest feedback, manage published status, and moderate complaints.",
};

export default async function AdminReviewsPage() {
  const supabase = await createClient();
  const admin = createServiceClient();

  const { data: reviews } = await admin
    .from("reviews")
    .select(`
      id, rating, comment, reply, reply_at, is_published, created_at, hotel_id, customer_id, booking_id,
      hotels(id, name, city, category),
      profiles!customer_id(full_name, phone, avatar_url)
    `)
    .order("created_at", { ascending: false });

  let items: AdminReviewItem[] = (reviews ?? []).map((r: any) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reply: r.reply,
    reply_at: r.reply_at,
    is_published: r.is_published ?? true,
    created_at: r.created_at,
    hotel_id: r.hotel_id,
    hotel_name: r.hotels?.name || "Verified Partner Property",
    hotel_city: r.hotels?.city || "India",
    hotel_category: r.hotels?.category || "hotel",
    customer_id: r.customer_id,
    customer_name: r.profiles?.full_name || "Verified Guest",
    customer_phone: r.profiles?.phone || "-",
    booking_id: r.booking_id,
  }));

  // If no reviews yet in database, provide representative demo records
  if (items.length === 0) {
    items = [
      {
        id: "rev-demo-01",
        rating: 5,
        comment: "Outstanding 4-hour stay before my evening flight from Mumbai. Spotless room, blazing fast WiFi, and seamless QR check-in.",
        reply: "Thank you for choosing us, Aarav! Delighted you enjoyed the seamless check-in.",
        reply_at: new Date(Date.now() - 86400000).toISOString(),
        is_published: true,
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        hotel_id: "demo-h1",
        hotel_name: "The Urban Haven",
        hotel_city: "Mumbai",
        hotel_category: "boutique",
        customer_id: "demo-u1",
        customer_name: "Aarav Sharma",
        customer_phone: "+91 98201 44552",
      },
      {
        id: "rev-demo-02",
        rating: 4,
        comment: "Great location near Koramangala. The room was clean and air conditioned. Perfect quiet pod for working between meetings.",
        reply: null,
        reply_at: null,
        is_published: true,
        created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
        hotel_id: "demo-h2",
        hotel_name: "Bloom Boutique Hotel",
        hotel_city: "Bengaluru",
        hotel_category: "hotel",
        customer_id: "demo-u2",
        customer_name: "Vikram Malhotra",
        customer_phone: "+91 98450 77112",
      },
      {
        id: "rev-demo-03",
        rating: 2,
        comment: "Air conditioning was dripping water and delayed my check-in by 10 minutes. Front desk was polite though.",
        reply: "Apologies for the inconvenience caused, Rohan. The AC unit has been serviced and repaired.",
        reply_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        is_published: true,
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        hotel_id: "demo-h3",
        hotel_name: "Hotel Royal Transit",
        hotel_city: "Delhi",
        hotel_category: "guest_house",
        customer_id: "demo-u3",
        customer_name: "Rohan Kapoor",
        customer_phone: "+91 99112 33445",
      },
    ];
  }

  return <AdminReviewsClient initialReviews={items} />;
}
