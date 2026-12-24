import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function HotelRootPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // If user is authenticated via Supabase, check if they already have a hotel property
  if (user) {
    const { data: org } = await supabase
      .from("organizations")
      .select("id, hotels(id)")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (!org || !org.hotels || org.hotels.length === 0) {
      redirect("/hotel/onboarding");
    }
  }

  // Fully onboarded or demo environment
  redirect("/hotel/dashboard");
}

