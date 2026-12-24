-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- FractionalStay – Seed Data Migration
-- Run in Supabase SQL Editor AFTER running 001_full_schema.sql
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- 1. Create a dummy system user profile if auth.users is empty or for testing
DO $$
DECLARE
  v_owner_id UUID;
  v_org1_id  UUID := '00000000-0000-4000-8000-000000000001';
  v_org2_id  UUID := '00000000-0000-4000-8000-000000000002';
  v_org3_id  UUID := '00000000-0000-4000-8000-000000000003';
  v_org4_id  UUID := '00000000-0000-4000-8000-000000000004';
  v_org5_id  UUID := '00000000-0000-4000-8000-000000000005';
  v_org6_id  UUID := '00000000-0000-4000-8000-000000000006';
  v_hotel1_id UUID := '11111111-1111-4111-8111-111111111111';
  v_hotel2_id UUID := '22222222-2222-4222-8222-222222222222';
  v_hotel3_id UUID := '33333333-3333-4333-8333-333333333333';
  v_hotel4_id UUID := '44444444-4444-4444-8444-444444444444';
  v_hotel5_id UUID := '55555555-5555-4555-8555-555555555555';
  v_hotel6_id UUID := '66666666-6666-4666-8666-666666666666';
  v_rt1_id   UUID := '11111111-1111-4111-8111-222222222201';
  v_rt2_id   UUID := '11111111-1111-4111-8111-222222222202';
  v_rt3_id   UUID := '22222222-2222-4222-8222-333333333301';
  v_rt4_id   UUID := '33333333-3333-4333-8333-444444444401';
  v_rt5_id   UUID := '44444444-4444-4444-8444-555555555501';
  v_rt6_id   UUID := '55555555-5555-4555-8555-666666666601';
  v_rt7_id   UUID := '66666666-6666-4666-8666-777777777701';
BEGIN
  -- Check if any user exists in auth.users
  SELECT id INTO v_owner_id FROM auth.users LIMIT 1;

  -- If no auth.users exist, we exit gracefully
  IF v_owner_id IS NULL THEN
    RAISE NOTICE 'No auth.users found. Please sign up at /register first, then rerun this seed to link organizations!';
    RETURN;
  END IF;

  -- 2. Organizations
  INSERT INTO public.organizations (id, owner_id, name, business_reg_number, gstin, commission_rate, verified_at)
  VALUES 
    (v_org1_id, v_owner_id, 'Grand Central Hospitality Group', 'CIN-U55101MH2021PTC362190', '27AAAAA0000A1Z5', 0.10, NOW()),
    (v_org2_id, v_owner_id, 'TechHub Hospitality BLR',        'CIN-U55101KA2022PTC112345', '29BBBBB1111B2Z6', 0.10, NOW()),
    (v_org3_id, v_owner_id, 'Aerocity Lodges Capital',        'CIN-U55101DL2020PTC998811', '07CCCCC2222C3Z7', 0.10, NOW()),
    (v_org4_id, v_owner_id, 'Hitec Pods Telangana',           'CIN-U55101TG2023PTC443322', '36DDDDD3333D4Z8', 0.10, NOW()),
    (v_org5_id, v_owner_id, 'Koregaon Park Retreats',         'CIN-U55101MH2022PTC556677', '27EEEEE4444E5Z9', 0.10, NOW()),
    (v_org6_id, v_owner_id, 'Central Tamil Nadu Stays',       'CIN-U55101TN2021PTC778899', '33FFFFF5555F6Z0', 0.10, NOW())
  ON CONFLICT (id) DO NOTHING;

  -- 3. Hotels
  INSERT INTO public.hotels (id, org_id, name, description, address, city, state, country, pincode, lat, lng, star_rating, category, amenities, images, is_active, approved_at)
  VALUES
    (
      v_hotel1_id, v_org1_id,
      'The Grand Central Hub — BKC',
      'Designed specifically for exam takers, airport transit, and remote professionals needing quiet, ultra-flexible hourly stays. Features ergonomic Herman Miller chairs, high-pressure rain showers, soundproof acoustic walls, and 500Mbps fiber internet.',
      'Plot C-59, G Block, Bandra Kurla Complex, Bandra East', 'Mumbai', 'Maharashtra', 'India', '400051',
      19.0657, 72.8687, 5, 'hotel',
      ARRAY['High-Speed 500Mbps Wi-Fi', 'Acoustic Soundproofing', 'Power Backup & Surge Protection', 'Ergonomic Workstation', 'Rain Shower & Fresh Grooming Kit', 'Luggage Storage & Security Lock', 'Express Gourmet Coffee Bar', '24/7 Digital Check-in'],
      ARRAY[
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    ),
    (
      v_hotel2_id, v_org2_id,
      'Indiranagar TechHub Suites',
      'Located in the heart of Indiranagar close to metro, startup hubs, and cafes. Designed for remote tech workers, founders, and visitors who need a reliable, quiet workspace with beds for power naps.',
      '100 Feet Road, HAL 2nd Stage, Indiranagar', 'Bengaluru', 'Karnataka', 'India', '560038',
      12.9784, 77.6408, 4, 'boutique',
      ARRAY['Gigabit Fiber Wi-Fi', 'Dual-Monitor Work Desks', 'Silent Meeting Pods', 'Specialty Coffee on Tap', 'Smart Lock Entry', 'Power Backup 24/7'],
      ARRAY[
        'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    ),
    (
      v_hotel3_id, v_org3_id,
      'Aerocity Transit & Exam Haven',
      'Located within Delhi Aerocity, 5 minutes from IGI Terminal 3. Tailored for transit passengers with 3 to 8 hour layovers, exam candidates appearing at South Delhi testing centres, and medical tourists.',
      'Asset 4, Hospitality District, Delhi Aerocity', 'Delhi', 'Delhi', 'India', '110037',
      28.5503, 77.1218, 4, 'hotel',
      ARRAY['Direct Terminal 3 Shuttle', 'Soundproof Triple-Glazed Windows', 'Steam & Sauna Access', 'Luggage Weighing & Wrapping', '24/7 Hot Buffet', 'Express Check-out'],
      ARRAY[
        'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    ),
    (
      v_hotel4_id, v_org4_id,
      'Hitec City Innovation Pods',
      'Modern, tech-forward micro-stay hotel in Madhapur near Cyber Towers. Popular with software engineers, candidates taking technical interviews, and consultants.',
      'Mindspace IT Park Road, Madhapur, Hitec City', 'Hyderabad', 'Telangana', 'India', '500081',
      17.4435, 78.3772, 4, 'hotel',
      ARRAY['1 Gbps Dedicated Fiber', 'Soundproof Booths', '24-Hour Cafe', 'Express Laundry Service', 'Keyless Smartphone Access'],
      ARRAY[
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    ),
    (
      v_hotel5_id, v_org5_id,
      'Koregaon Park Green Retreat',
      'Serene boutique hourly hotel in Pune leafy Koregaon Park. Quiet greenery, spacious desks, and organic cafe on ground floor. Ideal for UPSC & MPSC students and creative professionals.',
      'North Main Road, Lane 6, Koregaon Park', 'Pune', 'Maharashtra', 'India', '411001',
      18.5362, 73.8940, 4, 'boutique',
      ARRAY['Garden Terrace Workspaces', 'High-Speed Wi-Fi', 'Rain Shower', 'Organic Tea & Herbal Drinks', 'Quiet Library Zone'],
      ARRAY[
        'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    ),
    (
      v_hotel6_id, v_org6_id,
      'T. Nagar Transit Executive Suites',
      'Centrally positioned in Chennai commercial shopping and business district. Great for transit shoppers, professionals visiting consulates, or transit travelers through Chennai Central.',
      'G.N. Chetty Road, T. Nagar', 'Chennai', 'Tamil Nadu', 'India', '600017',
      13.0418, 80.2341, 4, 'hotel',
      ARRAY['Air Conditioning', 'High-Speed Wi-Fi', 'Luggage Locker', 'South Indian Filter Coffee', 'Hot Water Shower'],
      ARRAY[
        'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80'
      ],
      TRUE, NOW()
    )
  ON CONFLICT (id) DO NOTHING;

  -- 4. Room Types
  INSERT INTO public.room_types (id, hotel_id, name, description, capacity, amenities, images, base_hourly_rate, min_hours, max_hours, is_active)
  VALUES
    (v_rt1_id, v_hotel1_id, 'Executive Focus & Rest Pod', 'Private micro-pod equipped with an acoustic privacy pod, smart desk, USB-C fast charging, and a plush daybed with blackout blinds.', 1, ARRAY['Acoustic Pod', 'High-Speed Wi-Fi', 'USB-C Fast Chargers', 'Blackout Curtains', 'Daybed'], ARRAY['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'], 399, 1, 8, TRUE),
    (v_rt2_id, v_hotel1_id, 'Deluxe King Hourly Suite', 'Full-size hotel room with California King bed, luxury ensuite rain shower, mini-bar, and panoramic views of BKC skyline.', 2, ARRAY['King Bed', 'Ensuite Rain Shower', 'Skyline View', 'Smart TV', 'Ergonomic Desk'], ARRAY['https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'], 699, 2, 12, TRUE),
    (v_rt3_id, v_hotel2_id, 'Founder Focus Studio', 'Spacious studio with 34-inch 4K monitor, mechanical keyboard, standing desk, and queen bed for relaxing.', 2, ARRAY['4K External Monitor', 'Standing Desk', 'Queen Bed', 'Ensuite Shower', 'Fiber Wi-Fi'], ARRAY['https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80'], 449, 1, 10, TRUE),
    (v_rt4_id, v_hotel3_id, 'Layover Comfort Suite', 'Quiet room with plush memory foam queen mattress, blackout shades, multi-jet massage shower, and wake-up chime.', 2, ARRAY['Memory Foam Bed', 'Multi-Jet Shower', 'Blackout Shades', 'Fast Wi-Fi', 'Tea Maker'], ARRAY['https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80'], 499, 2, 12, TRUE),
    (v_rt5_id, v_hotel4_id, 'Cyber Focus Pod', 'Single pod engineered for deep work, technical assessments, or quick naps between shifts.', 1, ARRAY['Ultra-fast Wi-Fi', 'Noise-Cancelling Acoustic Panels', 'Single Daybed', 'Fresh Linen'], ARRAY['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'], 349, 1, 6, TRUE),
    (v_rt6_id, v_hotel5_id, 'Zen Garden Study Room', 'Quiet room facing garden bamboo trees, equipped with wooden study desk, book rack, and comfortable daybed.', 1, ARRAY['Garden View', 'Study Desk', 'High-Speed Wi-Fi', 'Rain Shower', 'Quiet Air Conditioning'], ARRAY['https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80'], 299, 1, 8, TRUE),
    (v_rt7_id, v_hotel6_id, 'Executive Refresh Suite', 'Compact room with plush daybed, attached modern bathroom with hot shower, and workspace.', 2, ARRAY['Attached Bathroom', 'Daybed', 'Wi-Fi', 'Hot Shower', 'Air Conditioning'], ARRAY['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80'], 319, 1, 8, TRUE)
  ON CONFLICT (id) DO NOTHING;

  -- 5. Individual Physical Rooms
  INSERT INTO public.rooms (hotel_id, room_type_id, room_number, floor, status)
  VALUES
    (v_hotel1_id, v_rt1_id, '101', 1, 'available'),
    (v_hotel1_id, v_rt1_id, '102', 1, 'available'),
    (v_hotel1_id, v_rt1_id, '103', 1, 'available'),
    (v_hotel1_id, v_rt2_id, '201', 2, 'available'),
    (v_hotel1_id, v_rt2_id, '202', 2, 'available'),
    (v_hotel2_id, v_rt3_id, '101', 1, 'available'),
    (v_hotel2_id, v_rt3_id, '102', 1, 'available'),
    (v_hotel3_id, v_rt4_id, '301', 3, 'available'),
    (v_hotel3_id, v_rt4_id, '302', 3, 'available'),
    (v_hotel4_id, v_rt5_id, '101', 1, 'available'),
    (v_hotel5_id, v_rt6_id, '101', 1, 'available'),
    (v_hotel6_id, v_rt7_id, '101', 1, 'available')
  ON CONFLICT (hotel_id, room_number) DO NOTHING;

  -- 6. Addons
  INSERT INTO public.addons (hotel_id, name, description, price, is_active)
  VALUES
    (v_hotel1_id, 'Airport Shuttle Drop (T1/T2)', 'Direct drop to Mumbai Airport Terminal 1 or 2', 450, TRUE),
    (v_hotel1_id, 'Fresh Grooming & Shower Kit', 'Toothbrush, razor, loofah, shampoo & luxury towel set', 149, TRUE),
    (v_hotel2_id, 'Aeropress Single-Origin Brew', 'Freshly brewed artisan roast delivered to your room', 120, TRUE),
    (v_hotel3_id, 'T3 Airport Terminal Shuttle', 'Direct AC van to Terminal 3 departures', 300, TRUE)
  ON CONFLICT DO NOTHING;

  RAISE NOTICE 'FractionalStay seed migration executed successfully!';
END $$;
