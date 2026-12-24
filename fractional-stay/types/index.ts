export type UserRole = 'SUPER_ADMIN' | 'HOTEL_OWNER' | 'HOTEL_STAFF' | 'CUSTOMER';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'NO_SHOW';
export type RoomStatus = 'available' | 'occupied' | 'cleaning' | 'maintenance' | 'blocked';
export type HotelCategory = 'hotel' | 'guest_house' | 'boutique' | 'serviced_apartment' | 'dormitory' | 'apartment';
export type VerificationStatus = 'DRAFT' | 'PENDING_VERIFICATION' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'SUSPENDED';
export type CancellationPolicy = '1_hour' | '2_hours' | 'no_refund';

// ─── Core DB Shapes ────────────────────────────────────────────────
export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  id_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  owner_id: string;
  name: string;
  logo_url: string | null;
  business_reg_number: string | null;
  gstin: string | null;
  stripe_connect_id: string | null;
  commission_rate: number;
  verified_at: string | null;
  created_at: string;
}

export interface Hotel {
  id: string;
  org_id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string | null;
  lat: number;
  lng: number;
  star_rating: number | null;
  category: HotelCategory;
  amenities: string[];
  images: string[];
  check_in_policy: string | null;
  house_rules: string | null;
  cancellation_policy: CancellationPolicy;
  is_active: boolean;
  approved_at: string | null;
  verification_status?: VerificationStatus;
  admin_notes?: string | null;
  is_paused_today?: boolean;
  pause_reason?: string | null;
  paused_until?: string | null;
  gender_policy?: 'MIXED' | 'MALE_ONLY' | 'FEMALE_ONLY';
  rules_and_restrictions?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoomType {
  id: string;
  hotel_id: string;
  name: string;
  description: string | null;
  capacity: number;
  amenities: string[];
  images: string[];
  base_hourly_rate: number;
  min_hours: number;
  max_hours: number;
  unit_type?: 'ROOM' | 'BED' | 'ENTIRE_FLAT';
  bathrooms_count?: number;
  total_units?: number;
  is_active: boolean;
  created_at: string;
}

export interface Room {
  id: string;
  room_type_id: string;
  hotel_id: string;
  room_number: string;
  floor: number | null;
  status: RoomStatus;
  notes: string | null;
  created_at: string;
}

export interface PricingRule {
  id: string;
  room_type_id: string;
  name: string | null;
  day_of_week: number[] | null;
  hour_start: number;
  hour_end: number;
  multiplier: number | null;
  flat_rate_override: number | null;
  valid_from: string | null;
  valid_to: string | null;
}

export interface Booking {
  id: string;
  booking_ref: string;
  room_id: string;
  room_type_id: string;
  hotel_id: string;
  customer_id: string;
  check_in_at: string;
  check_out_at: string;
  duration_hours: number;
  guests_count: number;
  status: BookingStatus;
  base_hourly_rate: number;
  room_subtotal: number;
  addon_total: number;
  discount_amount: number;
  platform_fee: number;
  hotel_payout: number;
  total_amount: number;
  currency: string;
  payment_intent_id: string | null;
  payment_method: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  refund_amount: number | null;
  refund_id: string | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Addon {
  id: string;
  hotel_id: string;
  name: string;
  description: string | null;
  price: number;
  is_active: boolean;
}

export interface Review {
  id: string;
  booking_id: string;
  customer_id: string;
  hotel_id: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  reply_at: string | null;
  is_published: boolean;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

// ─── API Response Types ─────────────────────────────────────────────
export interface HotelSearchResult {
  hotel_id: string;
  hotel_name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  star_rating: number | null;
  distance_km: number | null;
  images: string[];
  average_rating: number;
  review_count: number;
  amenities: string[];
  room_types: {
    room_type_id: string;
    name: string;
    capacity: number;
    hourly_rate: number;
    available_rooms_count: number;
    images: string[];
    amenities: string[];
    min_hours: number;
    max_hours: number;
  }[];
  ranking_multiplier?: number;
  is_pinned_city?: boolean;
  badge_label?: string;
}

export interface HotelDetail extends Hotel {
  room_types: (RoomType & { available_rooms_count: number })[];
  addons: Addon[];
  reviews: (Review & {
    customer_name?: string;
    avatar_url?: string | null;
    author?: string;
    avatar?: string | null;
    stayTag?: string;
    date?: string;
  })[];
  average_rating: number;
  review_count: number;
  host?: HostDetailInfo;
}

export interface BookingWithDetails extends Booking {
  hotel: Pick<Hotel, 'id' | 'name' | 'address' | 'city' | 'images'> | null;
  room_type: Pick<RoomType, 'name' | 'images'> | null;
  room: Pick<Room, 'room_number' | 'floor'> | null;
}

export interface PriceBreakdown {
  base_hourly_rate: number;
  room_subtotal: number;
  addon_total: number;
  discount_amount: number;
  platform_fee: number;
  hotel_payout: number;
  total_amount: number;
  duration_hours: number;
}

export interface SearchFilters {
  city: string;
  q?: string;
  date: string;
  check_in_time: string;
  duration_hours: number;
  lat?: number;
  lng?: number;
  radius_km?: number;
  min_price?: number;
  max_price?: number;
  amenities?: string[];
  category?: HotelCategory | string;
  sort?: 'price_asc' | 'price_desc' | 'distance' | 'rating' | 'recommended';
  page?: number;
  limit?: number;
}

export interface HotelDashboardData {
  today: {
    bookings_count: number;
    revenue: number;
    avg_duration_hours: number;
    occupancy_rate: number;
  };
  week: { bookings_count: number; revenue: number };
  timeline: {
    room_id: string;
    room_number: string;
    room_type: string;
    bookings: {
      booking_ref: string;
      check_in_at: string;
      check_out_at: string;
      status: BookingStatus;
      customer_name: string;
    }[];
  }[];
}

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export type ApiResponse<T> = { data: T; error?: never } | { data?: never; error: ApiError };

export interface SavedHotel {
  id: string;
  hotel_id: string;
  name: string;
  city: string;
  image: string;
  rating: number;
  reviewsCount: number;
  hourlyRate: number;
  tag: string;
  bufferSanitized: boolean;
  created_at?: string;
}

export interface HostDetailInfo {
  id: string;
  name: string;
  businessName?: string;
  title: string;
  avatar: string | null;
  bio: string | null;
  rating: number;
  reviewsCount: number;
  staysCompleted: number;
  yearsHosting?: number | string;
  responseRate?: string;
  responseTime?: string;
  languages?: string[];
  isSuperhost: boolean;
  idVerified: boolean;
  phone?: string | null;
  email?: string | null;
}

export interface HostProfile {
  id: string;
  name: string;
  title: string;
  joinedYear: string;
  avatar: string;

  bio: string;
  rating: number;
  reviewsCount: number;
  responseRate: string;
  responseTime: string;
  staysCompleted: number;
  languages: string[];
  verifiedBadges: string[];
  properties: {
    id: string;
    name: string;
    city: string;
    category?: string;
    image: string;
    rating: number;
    reviews: number;
    hourlyRate: number;
    tag: string;
  }[];
  reviews?: {
    id: string;
    author: string;
    rating: number;
    comment: string;
    date: string;
    propertyName: string;
  }[];
}

export interface ReviewSubmission {
  hotel_id: string;
  booking_id?: string;
  rating: number;
  comment: string;
  cleanliness_score?: number;
  speed_score?: number;
  uv_cleanliness_endorsed?: boolean;
}

export interface ConciergeMessage {
  hotel_id: string;
  message: string;
  guest_name?: string;
  guest_phone?: string;
}

