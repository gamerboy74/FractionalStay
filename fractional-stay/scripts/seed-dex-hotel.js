const fs = require('fs');
const dotenv = fs.readFileSync('.env.local', 'utf-8').replace(/^\uFEFF/, '');
const env = {};
dotenv.split(/\r?\n/).forEach(line => {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const OWNER_ID = '58a78082-89a7-45d5-97f3-777ee374f7c3';
const ORG_ID   = '77777777-7777-4777-8777-777777777777';
const HOTEL_ID = '88888888-8888-4888-8888-888888888888';
const RT1_ID   = '88888888-8888-4888-8888-111111111101';
const RT2_ID   = '88888888-8888-4888-8888-111111111102';
const ROOM101  = '88888888-8888-4888-8888-222222222101';
const ROOM102  = '88888888-8888-4888-8888-222222222102';
const ROOM201  = '88888888-8888-4888-8888-222222222201';
const ROOM202  = '88888888-8888-4888-8888-222222222202';
const BOOKING1 = '88888888-8888-4888-8888-333333333001';
const BOOKING2 = '88888888-8888-4888-8888-333333333002';
const BOOKING3 = '88888888-8888-4888-8888-333333333003';
const REVIEW1  = '88888888-8888-4888-8888-444444444001';

async function seed() {
  console.log('Seeding Dexter Storm hotel & partner profile data...');

  // 1. Update Profile
  const { error: profErr } = await supabase
    .from('profiles')
    .update({
      full_name: 'Dexter Storm',
      phone: '+91 98765 43210',
      role: 'HOTEL_OWNER',
      id_verified: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', OWNER_ID);
  if (profErr) console.error('Error updating profile:', profErr);
  else console.log('✓ Profile updated for Dexter Storm');

  // 2. Remove duplicate blank organizations
  const { error: delErr } = await supabase
    .from('organizations')
    .delete()
    .eq('owner_id', OWNER_ID)
    .neq('id', ORG_ID);
  if (delErr) console.warn('Warning deleting extra orgs:', delErr);
  else console.log('✓ Cleaned up duplicate empty organizations');

  // 3. Insert or update canonical organization
  const { error: orgErr } = await supabase
    .from('organizations')
    .upsert({
      id: ORG_ID,
      owner_id: OWNER_ID,
      name: 'Dexter Hospitality Group',
      business_reg_number: 'BANK:98765432109876|IFSC:HDFC0001234',
      gstin: '27DEXTR9988E1Z4',
      commission_rate: 0.10,
      verified_at: new Date().toISOString(),
    });
  if (orgErr) console.error('Error upserting organization:', orgErr);
  else console.log('✓ Canonical organization upserted');

  // 4. Insert or update Hotel
  const { error: hotelErr } = await supabase
    .from('hotels')
    .upsert({
      id: HOTEL_ID,
      org_id: ORG_ID,
      name: 'Dexter Boutique Transit Suites',
      description: 'Luxury daytime transit suites and micro-stays in Mumbai BKC. Ergonomic workstations, rainfall showers, high-speed fiber, and 30-min UV-C sanitization buffer.',
      address: 'Plaza IV, BKC Bandra East',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      pincode: '400051',
      lat: 19.0657,
      lng: 72.8687,
      star_rating: 5,
      category: 'boutique',
      amenities: ['High-Speed Wi-Fi', 'Rain Shower', 'Acoustic Soundproofing', 'Ergonomic Desk', 'UV-C Disinfection', '24/7 Front Desk'],
      images: [
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'
      ],
      cancellation_policy: '1_hour',
      check_in_policy: '30-min UV Buffer | Cleanliness standard: 30 mins',
      is_active: true,
      approved_at: new Date().toISOString(),
    });
  if (hotelErr) console.error('Error upserting hotel:', hotelErr);
  else console.log('✓ Hotel upserted');

  // 5. Room types
  const { error: rtErr } = await supabase
    .from('room_types')
    .upsert([
      {
        id: RT1_ID,
        hotel_id: HOTEL_ID,
        name: 'Executive Work & Nap Suite',
        description: 'Ergonomic workstation, Herman Miller chair, ultra-quiet soundproofing, rain shower, and premium bedding.',
        capacity: 2,
        amenities: ['Ergonomic Chair', 'Fiber Wi-Fi', 'Rain Shower', 'Power Backup'],
        images: ['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80'],
        base_hourly_rate: 499,
        min_hours: 1,
        max_hours: 12,
        is_active: true,
      },
      {
        id: RT2_ID,
        hotel_id: HOTEL_ID,
        name: 'Luxury Transit King Suite',
        description: 'Spacious king suite with deep-soak tub, smart entertainment display, and panoramic skyline view.',
        capacity: 2,
        amenities: ['King Bed', 'Soak Tub', 'Skyline View', 'Mini Bar'],
        images: ['https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'],
        base_hourly_rate: 799,
        min_hours: 2,
        max_hours: 12,
        is_active: true,
      }
    ]);
  if (rtErr) console.error('Error upserting room types:', rtErr);
  else console.log('✓ Room types upserted');

  // 6. Rooms
  const { error: roomsErr } = await supabase
    .from('rooms')
    .upsert([
      { id: ROOM101, room_type_id: RT1_ID, hotel_id: HOTEL_ID, room_number: '101', floor: 1, status: 'available' },
      { id: ROOM102, room_type_id: RT1_ID, hotel_id: HOTEL_ID, room_number: '102', floor: 1, status: 'available' },
      { id: ROOM201, room_type_id: RT2_ID, hotel_id: HOTEL_ID, room_number: '201', floor: 2, status: 'available' },
      { id: ROOM202, room_type_id: RT2_ID, hotel_id: HOTEL_ID, room_number: '202', floor: 2, status: 'available' },
    ]);
  if (roomsErr) console.error('Error upserting rooms:', roomsErr);
  else console.log('✓ Physical rooms upserted');

  // 7. Real Bookings
  const now = new Date();
  const pastCheckIn = new Date(now.getTime() - 4 * 3600000).toISOString();
  const pastCheckOut = new Date(now.getTime() - 1 * 3600000).toISOString();
  const activeCheckIn = new Date(now.getTime() - 1 * 3600000).toISOString();
  const activeCheckOut = new Date(now.getTime() + 2 * 3600000).toISOString();
  const futureCheckIn = new Date(now.getTime() + 5 * 3600000).toISOString();
  const futureCheckOut = new Date(now.getTime() + 8 * 3600000).toISOString();

  const { error: bookErr } = await supabase
    .from('bookings')
    .upsert([
      {
        id: BOOKING1,
        booking_ref: 'FS-DEX-8812',
        room_id: ROOM101,
        room_type_id: RT1_ID,
        hotel_id: HOTEL_ID,
        customer_id: OWNER_ID,
        check_in_at: pastCheckIn,
        check_out_at: pastCheckOut,
        duration_hours: 3,
        guests_count: 1,
        status: 'COMPLETED',
        base_hourly_rate: 499,
        room_subtotal: 1497,
        addon_total: 0,
        discount_amount: 0,
        platform_fee: 149.70,
        hotel_payout: 1347.30,
        total_amount: 1497,
        payment_intent_id: 'pi_dex_test_01',
        payment_method: 'card',
        paid_at: pastCheckIn,
        checked_in_at: pastCheckIn,
        checked_out_at: pastCheckOut,
      },
      {
        id: BOOKING2,
        booking_ref: 'FS-DEX-7934',
        room_id: ROOM102,
        room_type_id: RT1_ID,
        hotel_id: HOTEL_ID,
        customer_id: OWNER_ID,
        check_in_at: activeCheckIn,
        check_out_at: activeCheckOut,
        duration_hours: 3,
        guests_count: 1,
        status: 'CHECKED_IN',
        base_hourly_rate: 499,
        room_subtotal: 1497,
        addon_total: 0,
        discount_amount: 0,
        platform_fee: 149.70,
        hotel_payout: 1347.30,
        total_amount: 1497,
        payment_intent_id: 'pi_dex_test_02',
        payment_method: 'upi',
        paid_at: activeCheckIn,
        checked_in_at: activeCheckIn,
      },
      {
        id: BOOKING3,
        booking_ref: 'FS-DEX-9102',
        room_id: ROOM201,
        room_type_id: RT2_ID,
        hotel_id: HOTEL_ID,
        customer_id: OWNER_ID,
        check_in_at: futureCheckIn,
        check_out_at: futureCheckOut,
        duration_hours: 3,
        guests_count: 2,
        status: 'CONFIRMED',
        base_hourly_rate: 799,
        room_subtotal: 2397,
        addon_total: 0,
        discount_amount: 0,
        platform_fee: 239.70,
        hotel_payout: 2157.30,
        total_amount: 2397,
        payment_intent_id: 'pi_dex_test_03',
        payment_method: 'card',
        paid_at: now.toISOString(),
      },
    ]);
  if (bookErr) console.error('Error upserting bookings:', bookErr);
  else console.log('✓ Bookings upserted');

  // 8. Review for completed booking
  const { error: revErr } = await supabase
    .from('reviews')
    .upsert({
      id: REVIEW1,
      booking_id: BOOKING1,
      customer_id: OWNER_ID,
      hotel_id: HOTEL_ID,
      rating: 5,
      comment: 'Exceptional hourly transit stay in Mumbai BKC! Super quiet, spotless room, and instantaneous turnstile check-in.',
      reply: 'Thank you for staying at Dexter Boutique Transit Suites! We are delighted you enjoyed the tranquil work environment.',
      reply_at: now.toISOString(),
      is_published: true,
    });
  if (revErr) console.error('Error upserting review:', revErr);
  else console.log('✓ Review upserted');

  console.log('Seeding completed successfully!');
}

seed();
