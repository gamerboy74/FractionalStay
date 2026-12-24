import fs from "fs";
import { createClient } from "@supabase/supabase-js";

const dotenv = fs.readFileSync(".env.local", "utf-8").replace(/^\uFEFF/, "");
const env = {};
dotenv.split(/\r?\n/).forEach((line) => {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  console.log("🚀 Starting database seeding from schema and mock datasets...");

  // 1. Get an owner profile
  let { data: owner } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "HOTEL_OWNER")
    .limit(1)
    .maybeSingle();

  if (!owner) {
    const { data: anyProfile } = await supabase.from("profiles").select("id").limit(1).maybeSingle();
    owner = anyProfile;
  }
  const ownerId = owner?.id || "58a78082-89a7-45d5-97f3-777ee374f7c3";
  console.log("Using owner ID:", ownerId);

  const canonicalOrgId = "77777777-7777-4777-8777-777777777777";
  const org = {
    id: canonicalOrgId,
    owner_id: ownerId,
    name: "Dexter Hospitality & Stay Hub",
    business_reg_number: "CIN-U55101MH2024PTC987654",
    gstin: "27DEXTR9988E1Z4",
    commission_rate: 0.10,
    verified_at: new Date().toISOString()
  };
  await supabase.from("organizations").upsert(org);
  console.log("✓ Canonical organization synced");

  // 3. Hotels
  const hotels = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      org_id: canonicalOrgId,
      name: "The Grand Central Hub — BKC",
      description: "Designed specifically for exam takers, airport transit, and remote professionals needing quiet, ultra-flexible hourly stays. Features ergonomic Herman Miller chairs, high-pressure rain showers, soundproof acoustic walls, and 500Mbps fiber internet.",
      address: "Plot C-59, G Block, Bandra Kurla Complex, Bandra East",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      pincode: "400051",
      lat: 19.0657,
      lng: 72.8687,
      star_rating: 5,
      category: "hotel",
      amenities: ["High-Speed 500Mbps Wi-Fi", "Acoustic Soundproofing", "Power Backup & Surge Protection", "Ergonomic Workstation", "Rain Shower & Fresh Grooming Kit", "Luggage Storage & Security Lock", "Express Gourmet Coffee Bar", "24/7 Digital Check-in"],
      images: [
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Instant automated QR entry available 24/7. Valid government ID required.",
      house_rules: "Quiet floor hours 24/7. No smoking inside rooms. Maximum guest capacity strictly enforced.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      org_id: canonicalOrgId,
      name: "Olive Executive Suites Powai",
      description: "Nestled along the Powai Lake corridor, ideal for tech executives visiting IIT Bombay or Hiranandani business hubs. Ultra-fast WiFi, smart TV for presentations, and ergonomic work loungers.",
      address: "Central Avenue, Hiranandani Gardens, Powai",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      pincode: "400076",
      lat: 19.1197,
      lng: 72.9056,
      star_rating: 4,
      category: "hotel",
      amenities: ["High-Speed 300Mbps Wi-Fi", "Quiet Garden View", "Dedicated Work Desk", "Nespresso Machine", "Steam Iron & Wardrobe", "Secure Luggage Drop"],
      images: [
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Keyless door pin provided via WhatsApp 15 minutes prior to check-in.",
      house_rules: "No outside visitors allowed past midnight.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      org_id: canonicalOrgId,
      name: "Indiranagar TechHub Suites",
      description: "Located right on 100ft Road Indiranagar, steps from Bengaluru's best startups and cafes. Built for interview prep, investor call sprint sessions, and quick nap rejuvenations.",
      address: "100 Feet Road, HAL 2nd Stage, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      country: "India",
      pincode: "560038",
      lat: 12.9716,
      lng: 77.6412,
      star_rating: 5,
      category: "hotel",
      amenities: ["1Gbps Fiber Wi-Fi", "Dual Monitor Workstation", "Noise-Cancelling Pod", "Aeropress Coffee Station", "Standing Desk", "Power Shower"],
      images: [
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Express QR scan at the lobby digital turnstile.",
      house_rules: "Quiet coding environment. Maintain respectful phone etiquette in pods.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      org_id: canonicalOrgId,
      name: "Aerocity Transit & Exam Haven",
      description: "Directly opposite Indira Gandhi International Airport T3. Purpose-built for flight connections, UPSC/GATE exam candidates, and long layover rests.",
      address: "Asset Area 4, Hospitality District, Delhi Aerocity",
      city: "Delhi",
      state: "Delhi",
      country: "India",
      pincode: "110037",
      lat: 28.5562,
      lng: 77.1000,
      star_rating: 5,
      category: "hotel",
      amenities: ["Soundproof Acoustic Glazing", "Airport Shuttle Available", "Flight Status Display", "Blackout Sleep Chamber", "Rain Shower", "Free Express Breakfast Grab-and-Go"],
      images: [
        "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Self-service check-in kiosk with automated room key issuance.",
      house_rules: "Strict quiet zone between 10 PM and 7 AM.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    },
    {
      id: "55555555-5555-4555-8555-555555555555",
      org_id: canonicalOrgId,
      name: "Hitec City Innovation Pods",
      description: "Next to Mindspace IT Park and Cyber Towers. Micro-stay studio units tailored for software architects, interview candidates, and corporate road warriors.",
      address: "Hitec City Main Rd, Madhapur",
      city: "Hyderabad",
      state: "Telangana",
      country: "India",
      pincode: "500081",
      lat: 17.4474,
      lng: 78.3762,
      star_rating: 4,
      category: "hotel",
      amenities: ["High-Speed Wi-Fi", "Conference Display Screen", "Standing Desk", "Coffee Lounge Access", "Fresh Linens Guarantee"],
      images: [
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Instant app-based QR check-in.",
      house_rules: "Commercial video shoots require prior permissions.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    },
    {
      id: "66666666-6666-4666-8666-666666666666",
      org_id: canonicalOrgId,
      name: "Koregaon Park Green Retreat",
      description: "Serene fractional suites in leafy Lane 7 Koregaon Park. Quiet natural ambiance with ergonomic comfort, lush garden balconies, and fast Wi-Fi.",
      address: "Lane 7, Koregaon Park",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      pincode: "411001",
      lat: 18.5362,
      lng: 73.8940,
      star_rating: 5,
      category: "hotel",
      amenities: ["Garden Balcony", "Air Purifier", "Superfast Wi-Fi", "Espresso Machine", "Herbal Tea Kit", "Ergonomic Recliner"],
      images: [
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80"
      ],
      check_in_policy: "Digital concierge check-in.",
      house_rules: "Peaceful retreat. No loud audio after 9 PM.",
      cancellation_policy: "1_hour",
      is_active: true,
      approved_at: new Date().toISOString()
    }
  ];

  for (const h of hotels) {
    const { error } = await supabase.from("hotels").upsert(h);
    if (error) console.error("Hotel upsert error:", h.name, error.message);
  }
  console.log("✓ Hotels synced");

  // 4. Room Types
  const roomTypes = [
    {
      id: "11111111-1111-4111-8111-222222222201",
      hotel_id: "11111111-1111-4111-8111-111111111111",
      name: "Executive Focus & Rest Pod",
      description: "Private micro-pod equipped with an acoustic privacy pod, smart desk, USB-C fast charging, and a plush daybed with blackout blinds.",
      capacity: 1,
      amenities: ["Acoustic Pod", "High-Speed Wi-Fi", "USB-C Fast Chargers", "Blackout Curtains", "Daybed"],
      images: ["https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 399,
      min_hours: 1,
      max_hours: 12,
      is_active: true
    },
    {
      id: "11111111-1111-4111-8111-222222222202",
      hotel_id: "11111111-1111-4111-8111-111111111111",
      name: "Premium Transit Suite & Rain Shower",
      description: "Full-size private hotel suite with king-size posturepedic bed, ensuite marble rain shower, and complimentary executive refreshment mini-bar.",
      capacity: 2,
      amenities: ["King Bed", "Ensuite Rain Shower", "4K Smart TV", "Mini Fridge", "Work Desk", "Plush Bathrobe & Slippers"],
      images: ["https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 699,
      min_hours: 2,
      max_hours: 12,
      is_active: true
    },
    {
      id: "22222222-2222-4222-8222-333333333301",
      hotel_id: "22222222-2222-4222-8222-222222222222",
      name: "Deluxe King Hourly Suite",
      description: "Spacious studio with work alcove, sofa, and plush bedding. Peaceful view over the Powai greens.",
      capacity: 2,
      amenities: ["King Bed", "Powai Green View", "High-Speed Wi-Fi", "Rain Shower", "Work Desk"],
      images: ["https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 499,
      min_hours: 2,
      max_hours: 12,
      is_active: true
    },
    {
      id: "33333333-3333-4333-8333-444444444401",
      hotel_id: "33333333-3333-4333-8333-333333333333",
      name: "Founder's Focus Studio",
      description: "Designed for high-output work sessions. Features Herman Miller Aeron chair, 32-inch 4K monitor, and bean bag lounge for power naps.",
      capacity: 2,
      amenities: ["Aeron Chair", "4K Monitor", "Daybed", "Nespresso Machine", "Sound Absorbing Baffles"],
      images: ["https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 549,
      min_hours: 2,
      max_hours: 10,
      is_active: true
    },
    {
      id: "44444444-4444-4444-8444-555555555501",
      hotel_id: "44444444-4444-4444-8444-444444444444",
      name: "Layover Comfort Suite",
      description: "Complete quiet with heavy triple-glazed soundproofing. Plush memory-foam bed and restorative shower with luxury ayurvedic toiletries.",
      capacity: 2,
      amenities: ["Memory Foam Bed", "Triple-Glazed Windows", "Rain Shower", "Flight Info Display", "Luggage Valet"],
      images: ["https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 599,
      min_hours: 2,
      max_hours: 12,
      is_active: true
    },
    {
      id: "55555555-5555-4555-8555-666666666601",
      hotel_id: "55555555-5555-4555-8555-555555555555",
      name: "Cyber Focus Pod",
      description: "Ergonomic work pod with high-speed symmetric internet, acoustic isolation, and fresh shower facilities.",
      capacity: 1,
      amenities: ["Acoustic Isolation", "1Gbps Wi-Fi", "Ergonomic Chair", "Shower Access", "Power Sockets"],
      images: ["https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 349,
      min_hours: 1,
      max_hours: 8,
      is_active: true
    },
    {
      id: "66666666-6666-4666-8666-777777777701",
      hotel_id: "66666666-6666-4666-8666-666666666666",
      name: "Zen Garden Study Room",
      description: "Air-conditioned private room opening onto a peaceful garden. Equipped with a large writing desk, tea station, and comfortable daybed.",
      capacity: 2,
      amenities: ["Garden View", "Writing Desk", "Herbal Tea Station", "Plush Daybed", "Silent AC"],
      images: ["https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80"],
      base_hourly_rate: 429,
      min_hours: 2,
      max_hours: 12,
      is_active: true
    }
  ];

  for (const rt of roomTypes) {
    const { error } = await supabase.from("room_types").upsert(rt);
    if (error) console.error("Room type upsert error:", rt.name, error.message);
  }
  console.log("✓ Room Types synced");

  // 5. Rooms (3 rooms per room type for ample real availability)
  const rooms = [];
  for (const rt of roomTypes) {
    for (let i = 1; i <= 3; i++) {
      const roomNum = `${rt.name.startsWith("Executive") ? "10" : rt.name.startsWith("Premium") ? "20" : "30"}${i}`;
      rooms.push({
        hotel_id: rt.hotel_id,
        room_type_id: rt.id,
        room_number: roomNum,
        floor: Math.floor(parseInt(roomNum) / 100),
        status: "available"
      });
    }
  }

  for (const rm of rooms) {
    const { error } = await supabase.from("rooms").upsert(rm, { onConflict: "hotel_id,room_number" });
    if (error) console.error("Room upsert error:", rm.room_number, error.message);
  }
  console.log(`✓ ${rooms.length} Inventory Rooms synced`);

  // 6. Addons
  const addons = [
    { id: "11111111-1111-4111-8111-555555555501", hotel_id: "11111111-1111-4111-8111-111111111111", name: "Premium Grooming & Fresh Towel Kit", description: "L'Occitane toiletries, plush bath towel, shaving kit, and dental essentials", price: 149, is_active: true },
    { id: "11111111-1111-4111-8111-555555555502", hotel_id: "11111111-1111-4111-8111-111111111111", name: "Artisanal Coffee & Fresh Croissant Basket", description: "Freshly brewed single-origin pour-over with warm butter croissant", price: 199, is_active: true },
    { id: "11111111-1111-4111-8111-555555555503", hotel_id: "11111111-1111-4111-8111-111111111111", name: "Express Shirt Steaming & Press Service", description: "15-minute express professional steaming for formal business meetings", price: 120, is_active: true },
    { id: "22222222-2222-4222-8222-555555555501", hotel_id: "22222222-2222-4222-8222-222222222222", name: "Executive Breakfast Platter", description: "Eggs to order, sourdough toast, fresh fruit bowl, and fresh juice", price: 249, is_active: true },
    { id: "33333333-3333-4333-8333-555555555501", hotel_id: "33333333-3333-4333-8333-333333333333", name: "Dual-Monitor Docking Setup", description: "USB-C Thunderbolt dock with dual 4K monitors and mechanical keyboard", price: 199, is_active: true }
  ];

  for (const ad of addons) {
    const { error } = await supabase.from("addons").upsert(ad);
    if (error) console.error("Addon upsert error:", ad.name, error.message);
  }
  console.log("✓ Addons synced");

  console.log("🎉 Complete database seed finished successfully!");
}

run().catch(console.error);
