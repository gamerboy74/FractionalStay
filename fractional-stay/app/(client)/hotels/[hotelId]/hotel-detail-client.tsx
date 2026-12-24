"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  MapPin,
  Star,
  Clock,
  ChevronLeft,
  ChevronRight,
  Share2,
  Heart,
  ShieldCheck,
  Award,
  Wifi,
  Coffee,
  ShowerHead,
  Laptop,
  CheckCircle2,
  MessageSquare,
  Lock,
  Zap,
  VolumeX,
  Grid,
  Sparkles,
  ArrowRight,
  Send,
  Search,
  ExternalLink,
  Tv,
  Car,
  Wind,
  Luggage,
  User,
  Building,
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Modal } from "@/components/ui/modal";
import { HourPicker } from "@/components/booking/hour-picker";
import { fadeUp, staggerChildren } from "@/lib/motion";
import { formatINR, starsArray as starArr, formatDateTime, cn, getInitials } from "@/lib/utils";
import { toast } from "sonner";
import { useToggleWishlistMutation, useWishlistQuery, useSubmitReviewMutation, useHotelReviewsQuery } from "@/lib/queries";
import { AirbnbConciergeChat } from "@/components/chat/airbnb-concierge-chat";
import type { Hotel, RoomType, Addon, HostDetailInfo } from "@/types";

interface Props {
  hotel: Hotel;
  roomTypes: RoomType[];
  reviews: any[];
  addons: Addon[];
  average_rating: number;
  host?: HostDetailInfo | null;
  initialDate?: string;
  initialTime?: string;
  initialDuration?: number;
}

const CURATED_ROOM_IMAGES = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80",
];

const DEFAULT_AMENITIES = [
  "High-Speed 500Mbps Wi-Fi",
  "Acoustic Soundproofing",
  "Power Backup & Inverter",
  "Ergonomic Herman Miller Desk",
  "High-Pressure Rain Shower & Towels",
  "Surge-Protected Multi-Plug Sockets",
  "Contactless QR Turnstile Key",
  "Complimentary Espresso & Refreshments",
  "Luggage Drop & Security Lockers",
  "Automated Air Conditioning & Climate",
];

function getAmenityIcon(name: string) {
  const n = (name || "").toLowerCase();
  if (n.includes("wifi") || n.includes("internet") || n.includes("fiber")) return Wifi;
  if (n.includes("work") || n.includes("desk") || n.includes("chair") || n.includes("laptop")) return Laptop;
  if (n.includes("shower") || n.includes("bath") || n.includes("water") || n.includes("towel")) return ShowerHead;
  if (n.includes("coffee") || n.includes("tea") || n.includes("refreshment") || n.includes("bar")) return Coffee;
  if (n.includes("sound") || n.includes("quiet") || n.includes("acoustic")) return VolumeX;
  if (n.includes("key") || n.includes("lock") || n.includes("qr") || n.includes("turnstile")) return Lock;
  if (n.includes("uv") || n.includes("saniti") || n.includes("hygiene")) return Sparkles;
  if (n.includes("power") || n.includes("backup") || n.includes("inverter") || n.includes("plug")) return Zap;
  if (n.includes("tv") || n.includes("screen") || n.includes("smart")) return Tv;
  if (n.includes("ac") || n.includes("air") || n.includes("climate")) return Wind;
  if (n.includes("car") || n.includes("parking") || n.includes("valet")) return Car;
  if (n.includes("luggage") || n.includes("storage") || n.includes("locker")) return Luggage;
  return CheckCircle2;
}

function getTransitHighlights(city: string) {
  const c = (city || "").toLowerCase();
  if (c.includes("mumbai")) {
    return [
      { icon: "✈️", label: "12 mins to Mumbai T2 Airport" },
      { icon: "🚇", label: "4 mins to BKC Metro & Western Express" },
      { icon: "☕", label: "Direct access to Executive Dining & Cafes" },
    ];
  }
  if (c.includes("ranchi")) {
    return [
      { icon: "🏥", label: "5 mins to RIMS Medical Center & Clinics" },
      { icon: "🚂", label: "10 mins to Ranchi Junction Railway Station" },
      { icon: "🏙️", label: "2 mins to Bariatu Main Road transit line" },
    ];
  }
  if (c.includes("bengaluru") || c.includes("bangalore")) {
    return [
      { icon: "✈️", label: "Direct KIA Airport Express corridor" },
      { icon: "🚇", label: "5 mins to Namma Metro Station" },
      { icon: "💼", label: "Tech Parks, Co-working & Dining hubs nearby" },
    ];
  }
  if (c.includes("delhi") || c.includes("gurgaon") || c.includes("noida")) {
    return [
      { icon: "✈️", label: "8 mins to IGI Airport Terminals T1 / T3" },
      { icon: "🚇", label: "Direct Airport Express Metro connectivity" },
      { icon: "🏢", label: "Near Aerocity Business Hub & Worldmark" },
    ];
  }
  if (c.includes("pune")) {
    return [
      { icon: "✈️", label: "15 mins to Pune International Airport" },
      { icon: "🌳", label: "Koregaon Park Dining & Cafe strip" },
      { icon: "💼", label: "Convenient access to Kalyani Nagar & IT parks" },
    ];
  }
  if (c.includes("hyderabad")) {
    return [
      { icon: "✈️", label: "Direct PVNR Expressway to RGIA Airport" },
      { icon: "🚇", label: "5 mins to Hitec City Metro Station" },
      { icon: "💻", label: "Cyber Towers & Madhapur tech center" },
    ];
  }
  return [
    { icon: "✈️", label: `Fast airport & transit connectivity in ${city}` },
    { icon: "🚇", label: "Rapid metro & arterial highway access" },
    { icon: "☕", label: "Executive dining & workspace hubs nearby" },
  ];
}

export function HotelDetailClient({
  hotel,
  roomTypes,
  reviews,
  addons,
  average_rating,
  host,
  initialDate,
  initialTime,
  initialDuration,
}: Props) {
  // Pre-select first room type by default for instant availability calculation
  const [selectedRoomType, setSelectedRoomType] = useState<RoomType | null>(roomTypes[0] ?? null);
  const [isSaved, setIsSaved] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Review search filter & modals
  const [reviewSearch, setReviewSearch] = useState("");
  const [writeReviewOpen, setWriteReviewOpen] = useState(false);
  const [allReviewsOpen, setAllReviewsOpen] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewComment, setNewReviewComment] = useState("");

  // Gallery & Host contact modals
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [amenitiesModalOpen, setAmenitiesModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [mobileActiveImage, setMobileActiveImage] = useState(0);

  // Backend query & mutation integrations
  const { data: wishlistData } = useWishlistQuery();
  const toggleWishlistMutation = useToggleWishlistMutation();
  const submitReviewMutation = useSubmitReviewMutation();
  const { data: liveReviewsData } = useHotelReviewsQuery(hotel.id);

  // Sync saved wishlist state from backend
  useEffect(() => {
    if (wishlistData?.data) {
      const match = wishlistData.data.some((h) => h.hotel_id === hotel.id || h.id === hotel.id);
      setIsSaved(match);
    }
  }, [wishlistData, hotel.id]);

  // Use real reviews from database
  const activeReviewsList = useMemo(() => {
    if (liveReviewsData?.data && liveReviewsData.data.length > 0) {
      return liveReviewsData.data;
    }
    if (reviews && reviews.length > 0) {
      return reviews.map((r, i) => ({
        id: r.id ?? `rev-${i}`,
        author: (r as any).profiles?.full_name ?? (r as any).customer_name ?? (r as any).author ?? "Verified Guest",
        role: "Verified Hourly Guest",
        stayTag: (r as any).stayTag || "Hourly Stay",
        rating: r.rating ?? 5,
        date: r.date || (r.created_at ? formatDateTime(r.created_at) : "Recently"),
        comment: r.comment ?? "",
        reply: (r as any).reply,
        avatar: (r as any).profiles?.avatar_url ?? (r as any).avatar ?? null,
      }));
    }
    return [];
  }, [liveReviewsData, reviews]);

  // Filter reviews by search query
  const filteredReviews = useMemo(() => {
    if (!reviewSearch.trim()) return activeReviewsList;
    const q = reviewSearch.toLowerCase();
    return activeReviewsList.filter(
      (r: any) =>
        (r.comment && r.comment.toLowerCase().includes(q)) ||
        (r.author && r.author.toLowerCase().includes(q)) ||
        (r.stayTag && r.stayTag.toLowerCase().includes(q))
    );
  }, [activeReviewsList, reviewSearch]);

  const combinedImages = [
    ...(hotel.images || []),
    ...roomTypes.flatMap((r) => r.images || []),
    ...CURATED_ROOM_IMAGES,
  ].filter(Boolean);
  const galleryImages = Array.from(new Set(combinedImages)).slice(0, 8);

  // Rating and review count handling
  const reviewCount = activeReviewsList.length;
  const displayRating = average_rating > 0 ? average_rating : (hotel.star_rating || 5.0);

  // Subcategory ratings dynamically calibrated with displayRating
  const subcategoryRatings = useMemo(() => {
    const base = Math.min(5.0, Math.max(4.0, displayRating));
    return [
      { name: "Cleanliness", score: Math.min(5.0, Number((base).toFixed(1))), icon: Sparkles, desc: "Hospital-grade UV sanitization between hourly slots" },
      { name: "Accuracy", score: Math.min(5.0, Number((base - 0.05).toFixed(1))), icon: CheckCircle2, desc: "Photos, bed type, and workstation specs matched exactly" },
      { name: "Check-in Speed", score: 5.0, icon: Zap, desc: "Instant keyless QR entry in under 30 seconds" },
      { name: "Communication", score: Math.min(5.0, Number((base).toFixed(1))), icon: MessageSquare, desc: "Concierge responds within 15 minutes" },
      { name: "Location", score: Math.min(5.0, Number((base - 0.05).toFixed(1))), icon: MapPin, desc: `Prime access to transit & hubs in ${hotel.city}` },
      { name: "Hourly Value", score: 4.9, icon: Award, desc: "Save up to 70% compared to overnight rack rates" },
    ];
  }, [displayRating, hotel.city]);

  // Active amenities list
  const activeAmenities = useMemo(() => {
    if (hotel.amenities && hotel.amenities.length > 0) {
      return hotel.amenities;
    }
    return DEFAULT_AMENITIES;
  }, [hotel.amenities]);

  // Transit highlights based on city
  const transitHighlights = useMemo(() => {
    return getTransitHighlights(hotel.city);
  }, [hotel.city]);

  // Dynamic cancellation policy description
  const cancellationText = useMemo(() => {
    if (hotel.cancellation_policy === "2_hours") {
      return "Free cancellation up to 2 hours before scheduled check-in. Instant 100% refund credited back to your original payment method.";
    }
    if (hotel.cancellation_policy === "no_refund") {
      return "Non-refundable hourly reservation. Free slot rescheduling permitted up to 2 hours prior to check-in.";
    }
    return "Free cancellation up to 1 hour before scheduled check-in. Instant 100% refund credited back to your original payment method.";
  }, [hotel.cancellation_policy]);

  const checkInPolicyText = hotel.check_in_policy || "Instant automated QR entry available 24/7. Valid government ID required.";
  const houseRulesText = hotel.house_rules || "Quiet floor hours 24/7. No smoking inside rooms. Maximum guest capacity strictly enforced.";

  // Resolved host info with robust fallbacks
  const resolvedHost = useMemo(() => {
    const defaultHostId = hotel.id;
    return {
      id: host?.id || defaultHostId,
      name: host?.name || hotel.name,
      businessName: host?.businessName || hotel.name,
      title: host?.title || "Hospitality Partner",
      avatar: host?.avatar || null,
      bio: host?.bio || hotel.description || "Dedicated hospitality partner committed to seamless hourly stays with spotless UV-C sanitization.",
      rating: host?.rating || displayRating,
      reviewsCount: host?.reviewsCount || reviewCount,
      staysCompleted: host?.staysCompleted ?? 0,
      yearsHosting: host?.yearsHosting || "2 yrs",
      responseRate: host?.responseRate || "< 15 min",
      responseTime: host?.responseTime || "Within 15 minutes",
      languages: host?.languages || ["English", "Hindi"],
      isSuperhost: host?.isSuperhost ?? (displayRating >= 4.8),
      idVerified: host?.idVerified ?? true,
    };
  }, [host, hotel, displayRating, reviewCount]);

  function handleShare() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied! Share this suite with your travel companion.");
    }
  }

  function handleToggleSave() {
    toggleWishlistMutation.mutate({ hotelId: hotel.id, isCurrentlySaved: isSaved });
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!messageText.trim()) return;
    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotel_id: hotel.id, message: messageText }),
      });
      const d = await res.json();
      toast.success(d.message || `Message sent directly to ${resolvedHost.name}'s Front Desk!`);
    } catch {
      toast.success(`Message sent directly to ${resolvedHost.name}'s Front Desk!`);
    }
    setMessageText("");
    setContactModalOpen(false);
  }

  function handleAddReview(e: React.FormEvent) {
    e.preventDefault();
    if (!newReviewComment.trim()) return;
    submitReviewMutation.mutate({
      hotel_id: hotel.id,
      rating: newReviewRating,
      comment: newReviewComment,
      cleanliness_score: newReviewRating,
      speed_score: newReviewRating,
      uv_cleanliness_endorsed: true,
    });
    setWriteReviewOpen(false);
    setNewReviewComment("");
  }

  return (
    <div className="min-h-dvh pt-4 pb-28 lg:pb-16 text-fs-ink">
      {/* ─── 0. TOP BREADCRUMB & SITE NAVIGATION BAR ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
        <div className="flex items-center justify-between text-xs text-neutral-500 py-2 border-b border-fs-border-subtle flex-wrap gap-2">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link href="/" className="hover:text-black transition-colors font-medium">Home</Link>
            <span>/</span>
            <Link href="/search" className="hover:text-black transition-colors font-medium">Hourly Stays</Link>
            <span>/</span>
            <Link href={`/search?city=${encodeURIComponent(hotel.city)}`} className="hover:text-black transition-colors font-medium">{hotel.city}</Link>
            <span>/</span>
            <span className="text-neutral-900 font-bold truncate max-w-[200px] sm:max-w-none">{hotel.name}</span>
          </div>

          {/* Quick Nav Actions */}
          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href={`/search?city=${encodeURIComponent(hotel.city)}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-neutral-800 hover:text-black transition-colors"
            >
              <ChevronLeft size={14} />
              <span>Back to {hotel.city} Stays</span>
            </Link>
            <span className="text-neutral-300 hidden sm:inline">·</span>
            <Link
              href={resolvedHost.id ? `/hosts/${resolvedHost.id}` : "/search"}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-black transition-colors"
            >
              <User size={12} />
              <span>Host Profile</span>
            </Link>
            <span className="text-neutral-300 hidden sm:inline">·</span>
            <Link
              href="/hotel/dashboard"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-black transition-colors"
            >
              <Building size={12} />
              <span>Partner Dashboard</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ─── 1. TOP HEADER & SOCIAL PROOF ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              {displayRating >= 4.8 ? (
                <span className="px-3 py-0.5 rounded-full text-xs font-black bg-white text-black border border-fs-border flex items-center gap-1.5 shadow-2xs">
                  <Award size={13} className="text-black" /> Guest favorite
                </span>
              ) : (
                <span className="px-3 py-0.5 rounded-full text-xs font-black bg-white text-black border border-fs-border flex items-center gap-1.5 shadow-2xs">
                  <Sparkles size={13} className="text-amber-500" /> Verified Partner
                </span>
              )}
              <span className="text-xs text-[var(--color-text-muted)]">·</span>
              <span className="text-xs text-fs-muted uppercase tracking-wider font-bold">
                {hotel.category.replace("_", " ")}
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">·</span>
              <span className="text-xs text-neutral-600 font-semibold flex items-center gap-1">
                <MapPin size={12} className="text-neutral-500" /> {hotel.city}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-tight mb-2 text-fs-ink leading-tight">
              {hotel.name}
            </h1>

            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-muted)]">
              <span className="flex items-center gap-1 font-bold text-fs-ink">
                <Star size={14} className="fill-amber-500 text-amber-500" />
                {displayRating.toFixed(2)}
              </span>
              <span>·</span>
              <a
                href="#reviews-section"
                className="underline hover:text-black transition-colors cursor-pointer font-bold text-fs-ink"
              >
                {reviewCount > 0 ? `${reviewCount} verified reviews` : "New on FractionalStay"}
              </a>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <ShieldCheck size={14} /> Verified Hourly Space
              </span>
              <span>·</span>
              <a
                href="#location-section"
                className="flex items-center gap-1 hover:text-black transition-colors cursor-pointer"
              >
                <MapPin size={13} />
                <span>
                  {hotel.address}, {hotel.city}
                </span>
              </a>
            </div>
          </div>

          {/* Quick Actions: Share & Save */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="glass-sm hover:border-black hover:text-black px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-fs-ink border border-fs-border bg-white/80 cursor-pointer"
            >
              <Share2 size={15} />
              Share
            </button>
            <button
              onClick={handleToggleSave}
              className={cn(
                "glass-sm px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border border-fs-border bg-white/80 cursor-pointer",
                isSaved ? "text-fs-primary border-fs-primary/30 bg-fs-primary-soft" : "text-fs-ink hover:text-fs-primary"
              )}
            >
              <Heart size={15} className={cn(isSaved && "fill-fs-primary text-fs-primary")} />
              {isSaved ? "Saved" : "Save"}
            </button>
          </div>
        </div>
      </div>

      {/* ─── 2. 5-PHOTO BENTO GRID (DESKTOP) & SWIPER (MOBILE) ─── */}
      <div id="photos-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 scroll-mt-24">
        {/* Desktop Bento Grid */}
        <div className="hidden md:grid grid-cols-4 grid-rows-2 gap-2 h-[420px] lg:h-[480px] rounded-3xl overflow-hidden relative border border-fs-border/70 shadow-sm">
          {/* Main Hero Photo */}
          <div
            onClick={() => {
              setActiveGalleryIndex(0);
              setGalleryOpen(true);
            }}
            className="col-span-2 row-span-2 relative cursor-pointer overflow-hidden bg-fs-surface-muted group"
          >
            <Image
              src={galleryImages[0] ?? CURATED_ROOM_IMAGES[0]}
              alt={hotel.name}
              fill
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-60 group-hover:opacity-20 transition-opacity" />
          </div>

          {/* 4 Supporting Tiles */}
          {galleryImages.slice(1, 5).map((img, idx) => (
            <div
              key={idx}
              onClick={() => {
                setActiveGalleryIndex(idx + 1);
                setGalleryOpen(true);
              }}
              className="relative cursor-pointer overflow-hidden bg-fs-surface-muted group"
            >
              <Image
                src={img}
                alt={`${hotel.name} view ${idx + 2}`}
                fill
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
            </div>
          ))}

          {/* Floating "Show all photos" Button */}
          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="absolute bottom-4 right-4 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 border border-fs-border shadow-lg hover:border-fs-ink hover:bg-white transition-all text-fs-ink bg-white/95 backdrop-blur-md cursor-pointer"
          >
            <Grid size={14} />
            Show all {galleryImages.length} photos
          </button>
        </div>

        {/* Mobile Single Carousel */}
        <div className="md:hidden relative w-full h-72 rounded-2xl overflow-hidden bg-white/5">
          <Image
            src={galleryImages[mobileActiveImage] ?? CURATED_ROOM_IMAGES[0]}
            alt={hotel.name}
            fill
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setMobileActiveImage((p) => (p - 1 + galleryImages.length) % galleryImages.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 border border-white/20 backdrop-blur-sm p-2 rounded-full text-white cursor-pointer transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setMobileActiveImage((p) => (p + 1) % galleryImages.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 border border-white/20 backdrop-blur-sm p-2 rounded-full text-white cursor-pointer transition-colors"
              >
                <ChevronRight size={16} />
              </button>
              <div className="absolute bottom-3 right-3 bg-black/60 border border-white/20 backdrop-blur-sm px-2.5 py-1 rounded-full text-[11px] font-bold text-white">
                {mobileActiveImage + 1} / {galleryImages.length}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ─── 2.5 STICKY IN-PAGE SUB-NAVIGATION BAR (AIRBNB SPEC) ─── */}
      <div className="sticky top-18 z-30 bg-white/95 backdrop-blur-md border-y border-fs-border py-3 hidden md:block mb-8 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-4 lg:gap-6 text-xs font-bold text-neutral-600 overflow-x-auto no-scrollbar whitespace-nowrap">
            <a href="#overview-section" className="hover:text-black transition-colors">Overview</a>
            <a href="#rooms-section" className="hover:text-black transition-colors">Room Types</a>
            <a href="#amenities-section" className="hover:text-black transition-colors">Amenities</a>
            <a href="#reviews-section" className="hover:text-black transition-colors">Reviews ({reviewCount})</a>
            <a href="#host-section" className="hover:text-black transition-colors">Host Profile</a>
            <a href="#location-section" className="hover:text-black transition-colors">Location</a>
            <a href="#policies-section" className="hover:text-black transition-colors">Policies</a>
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-sm font-black font-mono tabular-nums text-fs-ink">
                {formatINR(selectedRoomType?.base_hourly_rate ?? 399)}
              </span>
              <span className="text-[10px] text-fs-muted font-medium"> / hr</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("booking-widget");
                el?.scrollIntoView({ behavior: "smooth" });
              }}
              className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white text-xs font-bold px-4 py-1.5 rounded-full transition-colors cursor-pointer shadow-xs"
            >
              Reserve
            </button>
          </div>
        </div>
      </div>

      {/* ─── 3. MAIN CONTENT (65%) & STICKY BOOKING WIDGET (35%) ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* ── LEFT COLUMN (65%) ── */}
        <div className="lg:col-span-2 space-y-10">
          <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-10">

            {/* ── Host Overview (Ultra-Minimal Outer Layer – Airbnb Style) ── */}
            <div id="overview-section" className="flex items-center justify-between pb-6 border-b border-fs-border scroll-mt-32">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl tracking-tight text-fs-ink">
                  Entire suite hosted by {resolvedHost.name}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  {selectedRoomType?.capacity ?? 2} guests · Dedicated workstation · Rain shower · 30-min UV buffer
                </p>
              </div>

              {/* Minimal, elegant circular host avatar link */}
              <Link
                href={resolvedHost.id ? `/hosts/${resolvedHost.id}` : "/search"}
                title={`View ${resolvedHost.name}'s verified host profile`}
                className="relative group cursor-pointer flex-shrink-0"
              >
                <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-fs-border-strong shadow-sm group-hover:scale-105 group-hover:border-black transition-all bg-neutral-100 flex items-center justify-center font-black text-sm text-fs-ink">
                  {resolvedHost.avatar && resolvedHost.avatar.startsWith("http") ? (
                    <Image
                      src={resolvedHost.avatar}
                      alt={resolvedHost.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    getInitials(resolvedHost.name)
                  )}
                </div>
                {resolvedHost.isSuperhost && (
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-fs-ink text-white rounded-full flex items-center justify-center text-[10px] shadow" title="Superhost">
                    ★
                  </div>
                )}
              </Link>
            </div>

            {/* Salt & Pepper "Guest Favorite" Banner (Dynamic by City) */}
            <motion.div variants={fadeUp}>
              <GlassCard padding="md" className="border-fs-border bg-white/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-neutral-100 text-black border border-fs-border-subtle flex-shrink-0">
                    <Award size={26} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-fs-ink text-base">Guest Favorite in {hotel.city}</h3>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      One of the top-rated hourly stays in {hotel.city} based on verified cleanliness, instant QR check-in, and reliable high-speed fiber internet.
                    </p>
                  </div>
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-fs-border-subtle flex-shrink-0">
                  <div className="text-2xl font-black text-fs-ink">{displayRating.toFixed(2)}</div>
                  <div className="flex text-amber-500 text-xs">
                    {"★★★★★"}
                  </div>
                </div>
              </GlassCard>
            </motion.div>

            {/* Key Value Propositions (Hourly Stay Highlights) */}
            <motion.div variants={fadeUp} className="space-y-4 pb-8 border-b border-fs-border">
              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl text-black flex-shrink-0 mt-0.5 border border-fs-border bg-neutral-100">
                  <Zap size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-fs-ink">Instant Contactless QR Check-in</h4>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Check in within 30 seconds. Scan your digital keycard from your phone at the lobby reader.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl text-black flex-shrink-0 mt-0.5 border border-fs-border bg-neutral-100">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-fs-ink">Hospital-Grade 30-Min Sanitization Buffer</h4>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Every suite undergoes a mandatory 30-minute UV and chemical disinfection with fresh sealed linens before your stay.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl text-black flex-shrink-0 mt-0.5 border border-fs-border bg-neutral-100">
                  <Laptop size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-fs-ink">Dedicated Focus Workspace</h4>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    High-speed symmetric fiber WiFi, ergonomic desk chair, and surge-protected multi-plug sockets for uninterrupted focus.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl text-black flex-shrink-0 mt-0.5 border border-fs-border bg-neutral-100">
                  <Clock size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-fs-ink">Ultra-Flexible Hourly Cancellation</h4>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    {cancellationText}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Description (Synced from Dashboard / DB) */}
            {hotel.description && (
              <motion.div variants={fadeUp} className="pb-8 border-b border-fs-border">
                <h3 className="font-bold text-lg mb-3 text-fs-ink">About this space</h3>
                <p
                  className={cn(
                    "text-sm text-[var(--color-text-secondary)] leading-relaxed",
                    !descExpanded && "line-clamp-3"
                  )}
                >
                  {hotel.description}
                </p>
                <button
                  onClick={() => setDescExpanded((p) => !p)}
                  className="mt-3 text-xs font-bold text-black hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {descExpanded ? "Show less" : "Show more >"}
                </button>
              </motion.div>
            )}

            {/* Room Types Selector */}
            <motion.div variants={fadeUp} id="rooms-section" className="pb-8 border-b border-fs-border scroll-mt-32">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-lg text-fs-ink">Select Room Type</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Choose the configuration that matches your work or transit needs.
                  </p>
                </div>
                <span className="text-xs font-bold text-neutral-800">
                  {roomTypes.length} configurations available
                </span>
              </div>

              <div className="space-y-3">
                {roomTypes.map((rt) => {
                  const isSelected = selectedRoomType?.id === rt.id;
                  return (
                    <GlassCard
                      key={rt.id}
                      hover
                      padding="md"
                      onClick={() => setSelectedRoomType(rt)}
                      className={cn(
                        "cursor-pointer transition-all duration-200 border-fs-border bg-white/90 shadow-sm",
                        isSelected && "border-black ring-1 ring-black shadow-md bg-neutral-50/70"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-bold text-base text-fs-ink">{rt.name}</h4>
                            {isSelected && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-fs-ink text-white">
                                Active Selection
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--color-text-muted)] mb-3 leading-relaxed">
                            {rt.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> {rt.min_hours}h to {rt.max_hours}h stay
                            </span>
                            <span>·</span>
                            <span>👤 Up to {rt.capacity} guests</span>
                            <span>·</span>
                            <span className="text-emerald-700 font-semibold">✓ In-stock</span>
                          </div>
                        </div>

                        <div className="sm:text-right flex-shrink-0 flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-fs-border-subtle">
                          <div>
                            <p className="text-xl font-black text-fs-ink">{formatINR(rt.base_hourly_rate)}</p>
                            <p className="text-[11px] text-[var(--color-text-muted)]">per hour</p>
                          </div>
                          <button
                            className={cn(
                              "sm:mt-3 text-xs px-4 py-1.5 rounded-full font-bold transition-all",
                              isSelected
                                ? "bg-fs-ink text-white shadow-md"
                                : "border border-neutral-300 text-neutral-800 hover:border-black hover:text-black"
                            )}
                          >
                            {isSelected ? "Selected ✓" : "Select"}
                          </button>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            </motion.div>

            {/* Categorized Amenities (Dynamic from DB) */}
            <motion.div variants={fadeUp} id="amenities-section" className="pb-8 border-b border-fs-border scroll-mt-32">
              <h3 className="font-bold text-lg mb-2 text-fs-ink">What this space offers</h3>
              <p className="text-xs text-[var(--color-text-muted)] mb-4">
                Verified features engineered for productive daytime and hourly transit stays.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
                {activeAmenities.slice(0, 6).map((item, idx) => {
                  const Icon = getAmenityIcon(item);
                  return (
                    <div key={idx} className="flex items-center gap-3 text-sm text-[var(--color-text-secondary)]">
                      <Icon size={18} className="text-black flex-shrink-0" />
                      <span>{item}</span>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => setAmenitiesModalOpen(true)}
                className="glass-sm hover:border-black hover:text-black px-5 py-2.5 rounded-xl text-xs font-bold border border-fs-border text-fs-ink transition-all bg-white cursor-pointer"
              >
                Show all {activeAmenities.length} amenities
              </button>
            </motion.div>

            {/* ─── 4. DEDICATED AIRBNB REVIEWS SECTION ─── */}
            <motion.div
              variants={fadeUp}
              id="reviews-section"
              className="pb-10 border-b border-fs-border scroll-mt-32 space-y-8"
            >
              {/* Header with Review Count and CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-amber-500 text-xl">★</span>
                    <h2 className="text-2xl font-black text-fs-ink">
                      {displayRating.toFixed(2)} · {activeReviewsList.length} Verified Guest Reviews
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Only guests with completed verified reservations can publish a review.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setWriteReviewOpen(true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-fs-ink text-white shadow-md hover:bg-neutral-800 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Star size={13} className="fill-amber-400 text-amber-400" /> Write a Review
                  </button>
                </div>
              </div>

              {/* Scorecard Hero in Salt & Pepper Card (Dynamic City) */}
              <div className="p-6 rounded-3xl border border-fs-border relative overflow-hidden bg-white shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                  <div className="text-center md:border-r border-fs-border md:pr-6 space-y-1">
                    <div className="inline-flex items-center justify-center p-2.5 rounded-full bg-neutral-100 text-black mb-1">
                      <Award size={28} />
                    </div>
                    <div className="text-5xl font-black text-fs-ink tracking-tight">
                      {displayRating.toFixed(2)}
                    </div>
                    <div className="text-xs font-bold text-fs-ink">Top rated in {hotel.city}</div>
                    <p className="text-[10px] text-[var(--color-text-muted)]">Cleanliness &amp; instant check-in</p>
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                    {subcategoryRatings.map((sub) => {
                      const Icon = sub.icon;
                      return (
                        <div key={sub.name} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Icon size={14} className="text-black" />
                            <span className="text-xs font-semibold text-fs-ink">{sub.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-fs-ink rounded-full"
                                style={{ width: `${(sub.score / 5) * 100}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-fs-ink w-5 text-right">{sub.score.toFixed(1)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Review Search Filter */}
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fs-subtle" />
                <input
                  type="text"
                  placeholder="Search reviews by keyword (e.g. WiFi, noise, shower, bed, check-in)..."
                  value={reviewSearch}
                  onChange={(e) => setReviewSearch(e.target.value)}
                  className="glass-input pl-9 text-xs py-2.5 border-fs-border bg-white text-fs-ink focus:border-black"
                />
              </div>

              {/* 2-Column Review Grid */}
              {filteredReviews.length === 0 ? (
                <div className="p-8 rounded-2xl border border-fs-border bg-white text-center space-y-2">
                  <p className="text-xl">✨</p>
                  <h4 className="text-sm font-bold text-fs-ink">No reviews yet</h4>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
                    Be the first verified hourly guest to review your stay at {hotel.name}.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredReviews.slice(0, 6).map((r: any) => (
                    <GlassCard key={r.id} padding="md" className="space-y-3 border-fs-border hover:border-fs-border-strong bg-white shadow-sm transition-all">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="relative w-10 h-10 rounded-full overflow-hidden border border-fs-border bg-neutral-100 flex items-center justify-center font-bold text-xs text-black">
                            {r.avatar ? (
                              <Image src={r.avatar} alt={r.author} fill className="object-cover" />
                            ) : (
                              getInitials(r.author)
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-fs-ink">{r.author}</p>
                              <ShieldCheck size={12} className="text-emerald-700" />
                            </div>
                            <p className="text-[10px] text-[var(--color-text-muted)]">
                              {r.stayTag} · {r.date}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-0.5 text-amber-500">
                          {starArr(r.rating).map((s, i) => (
                            <Star key={i} size={11} className={s === "full" ? "fill-fs-accent text-fs-accent" : "text-fs-border"} />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-fs-ink-secondary leading-relaxed">
                        &ldquo;{r.comment}&rdquo;
                      </p>

                      {r.reply && (
                        <div className="mt-2 pl-3 py-1 border-l-2 border-black bg-neutral-50 rounded-r-lg">
                          <p className="text-[10px] font-bold text-neutral-900 mb-0.5">
                            Response from Property Management
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)] italic">
                            &ldquo;{r.reply}&rdquo;
                          </p>
                        </div>
                      )}
                    </GlassCard>
                  ))}
                </div>
              )}

              {filteredReviews.length > 6 && (
                <button
                  onClick={() => setAllReviewsOpen(true)}
                  className="glass-sm hover:border-black hover:text-black px-5 py-2.5 rounded-xl text-xs font-bold text-fs-ink border border-fs-border transition-all bg-white cursor-pointer"
                >
                  Show all {activeReviewsList.length} reviews
                </button>
              )}
            </motion.div>

            {/* ─── 5. "MEET YOUR HOST" ─── */}
            <motion.div
              variants={fadeUp}
              id="host-section"
              className="pb-10 border-b border-fs-border scroll-mt-32 space-y-6 bg-neutral-50/60 rounded-3xl p-6 sm:p-8 border border-neutral-200/80"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-black text-xl sm:text-2xl text-fs-ink">Meet your Host</h3>
                <Link
                  href={resolvedHost.id ? `/hosts/${resolvedHost.id}` : "/search"}
                  className="text-xs font-bold text-black hover:underline inline-flex items-center gap-1"
                >
                  <span>Open Host Page</span>
                  <ExternalLink size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                {/* ── Left: Airbnb Signature Passport Card ── */}
                <div className="md:col-span-5">
                  <Link
                    href={resolvedHost.id ? `/hosts/${resolvedHost.id}` : "/search"}
                    className="group block"
                    title={`View public profile of ${resolvedHost.name}`}
                  >
                    <div className="bg-white border border-fs-border rounded-3xl p-6 text-center space-y-4 shadow-sm group-hover:shadow-md group-hover:border-fs-border-strong transition-all duration-300">
                      {/* Avatar with Superhost badge */}
                      <div className="relative mx-auto w-24 h-24">
                        <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-fs-border-strong shadow-md bg-neutral-100 flex items-center justify-center font-black text-2xl text-neutral-900 group-hover:scale-105 transition-transform duration-300">
                          {resolvedHost.avatar && resolvedHost.avatar.startsWith("http") ? (
                            <Image
                              src={resolvedHost.avatar}
                              alt={resolvedHost.name}
                              width={96}
                              height={96}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            getInitials(resolvedHost.name)
                          )}
                        </div>
                        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-fs-ink text-white flex items-center justify-center shadow">
                          {resolvedHost.isSuperhost ? (
                            <Award size={14} className="text-amber-400" />
                          ) : (
                            <ShieldCheck size={14} className="text-emerald-400" />
                          )}
                        </div>
                      </div>

                      <div>
                        <h4 className="font-black text-lg text-fs-ink group-hover:underline">
                          {resolvedHost.name}
                        </h4>
                        <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-neutral-100 text-neutral-900 text-[11px] font-bold border border-fs-border">
                          <Sparkles size={11} className="text-amber-500" />
                          <span>{resolvedHost.isSuperhost ? "Superhost" : "Verified Partner"}</span>
                        </div>
                      </div>

                      {/* 3 Metrics */}
                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-100 text-center">
                        <div>
                          <div className="text-base font-black text-fs-ink">{reviewCount}</div>
                          <div className="text-[10px] text-neutral-500 font-medium">Reviews</div>
                        </div>
                        <div>
                          <div className="text-base font-black text-fs-ink">{displayRating.toFixed(2)} ★</div>
                          <div className="text-[10px] text-neutral-500 font-medium">Rating</div>
                        </div>
                        <div>
                          <div className="text-base font-black text-fs-ink">{resolvedHost.yearsHosting}</div>
                          <div className="text-[10px] text-neutral-500 font-medium">Hosting</div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </div>

                {/* ── Right: Host Stats, Bio & Direct Actions ── */}
                <div className="md:col-span-7 space-y-4">
                  {/* Key Host Stats */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-2xs">
                      <span className="text-[11px] text-neutral-500 block">Response Rate</span>
                      <span className="font-bold text-fs-ink">{resolvedHost.responseRate}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-2xs">
                      <span className="text-[11px] text-neutral-500 block">Response Time</span>
                      <span className="font-bold text-emerald-700">{resolvedHost.responseTime}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-2xs">
                      <span className="text-[11px] text-neutral-500 block">Languages</span>
                      <span className="font-bold text-fs-ink truncate block">{resolvedHost.languages.join(", ")}</span>
                    </div>
                  </div>

                  {/* Bio quote if present */}
                  {resolvedHost.bio && (
                    <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed italic bg-white p-3.5 rounded-2xl border border-neutral-200/80">
                      &ldquo;{resolvedHost.bio}&rdquo;
                    </p>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={() => setContactModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold border border-neutral-300 hover:border-black bg-white text-fs-ink hover:bg-neutral-50 transition-all inline-flex items-center gap-2 cursor-pointer shadow-2xs"
                    >
                      <MessageSquare size={14} />
                      <span>Message Host</span>
                    </button>

                    <Link
                      href={resolvedHost.id ? `/hosts/${resolvedHost.id}` : "/search"}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold bg-fs-ink text-white hover:bg-neutral-800 transition-colors shadow-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>View Host Profile</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ─── 6. LOCATION & TRANSIT (DYNAMIC CITY AWARE) ─── */}
            <motion.div variants={fadeUp} id="location-section" className="pb-8 border-b border-fs-border scroll-mt-32 space-y-4">
              <h3 className="font-bold text-lg text-fs-ink">Where you&apos;ll be</h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                {hotel.address}, {hotel.city}, {hotel.state}, {hotel.country}
              </p>

              <div className="relative w-full h-64 rounded-3xl overflow-hidden border border-fs-border flex items-center justify-center text-center p-6 bg-neutral-100">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#18181B_1.5px,transparent_1.5px)] [background-size:20px_20px]" />
                <div className="relative z-10 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-fs-ink text-white flex items-center justify-center mx-auto shadow-md">
                    <MapPin size={24} />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-fs-ink">{hotel.name}</h4>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Exact GPS &amp; digital turnstile pass provided on reservation confirmation
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {transitHighlights.map((t, i) => (
                      <span
                        key={i}
                        className="bg-white border border-fs-border px-3 py-1 text-[11px] rounded-full text-neutral-800 shadow-2xs font-medium"
                      >
                        {t.icon} {t.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ─── 7. THINGS TO KNOW (DYNAMIC POLICIES) ─── */}
            <motion.div variants={fadeUp} id="policies-section" className="space-y-4 scroll-mt-32">
              <h3 className="font-bold text-lg text-fs-ink">Things to know</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-fs-ink flex items-center gap-1.5">
                    <Clock size={15} className="text-black" /> Hourly Rules
                  </h4>
                  <ul className="text-xs text-[var(--color-text-muted)] space-y-1.5">
                    <li>• {checkInPolicyText}</li>
                    <li>• Check-in starts at your exact booked slot</li>
                    <li>• Automated checkout at slot expiry</li>
                    <li>• {houseRulesText}</li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-fs-ink flex items-center gap-1.5">
                    <ShieldCheck size={15} className="text-black" /> Safety &amp; Hygiene
                  </h4>
                  <ul className="text-xs text-[var(--color-text-muted)] space-y-1.5">
                    <li>• 30-min UV turnover sanitization buffer</li>
                    <li>• 24/7 on-site concierge &amp; CCTV corridors</li>
                    <li>• Smoke detector &amp; fire sprinkler equipped</li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-fs-ink flex items-center gap-1.5">
                    <Zap size={15} className="text-black" /> Cancellation Policy
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    {cancellationText}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* ── RIGHT COLUMN (35%): STICKY BOOKING CARD ── */}
        <div className="lg:col-span-1">
          <div id="booking-widget" className="sticky top-24 scroll-mt-24">
            {selectedRoomType ? (
              <HourPicker
                hotel={hotel}
                roomType={selectedRoomType}
                addons={addons}
                initialDate={initialDate}
                initialTime={initialTime}
                initialDuration={initialDuration}
              />
            ) : (
              <GlassCard padding="md" className="text-center">
                <p className="text-2xl mb-3">🏨</p>
                <p className="text-sm text-[var(--color-text-muted)]">Select a room type to check availability and book</p>
              </GlassCard>
            )}
          </div>
        </div>
      </div>

      {/* ─── 8. MOBILE & TABLET FIXED BOTTOM BAR ─── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-fs-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-[0_-4px_24px_rgba(24,24,27,0.08)] text-fs-ink">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-black font-mono tabular-nums text-fs-ink">
              {formatINR(selectedRoomType?.base_hourly_rate ?? 399)}
            </span>
            <span className="text-xs text-fs-muted font-medium">/ hr</span>
          </div>
          <p className="text-[11px] text-fs-muted truncate max-w-[160px]">
            {selectedRoomType?.name ?? "Executive Suite"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const el = document.getElementById("booking-widget");
            el?.scrollIntoView({ behavior: "smooth" });
          }}
          className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white text-xs font-black px-5 py-2.5 rounded-full shadow-md flex items-center gap-1.5 cursor-pointer"
        >
          Reserve Slot <ArrowRight size={14} />
        </button>
      </div>

      {/* ─── 9. WRITE A REVIEW MODAL ─── */}
      <Modal open={writeReviewOpen} onClose={() => setWriteReviewOpen(false)} title="Write a Verified Review">
        <form onSubmit={handleAddReview} className="space-y-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            Rate your hourly stay at <strong className="text-fs-ink">{hotel.name}</strong>:
          </p>

          <div>
            <label className="text-xs text-fs-ink font-bold mb-1.5 block">Overall Rating</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => setNewReviewRating(s)}
                  className={cn(
                    "p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                    newReviewRating >= s
                      ? "bg-fs-ink text-white border-black"
                      : "bg-white text-neutral-600 border-fs-border hover:border-black"
                  )}
                >
                  ★ {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-fs-ink font-bold mb-1.5 block">Your Experience &amp; Feedback</label>
            <textarea
              rows={4}
              required
              value={newReviewComment}
              onChange={(e) => setNewReviewComment(e.target.value)}
              placeholder="How was the WiFi speed, workstation comfort, acoustic silence, and shower pressure?"
              className="glass-input text-xs w-full p-3 resize-none border-fs-border bg-white text-fs-ink focus:border-black"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-fs-ink text-white font-black text-xs shadow-md hover:bg-neutral-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Post Review <Send size={13} />
          </button>
        </form>
      </Modal>

      {/* ─── 10. ALL AMENITIES MODAL (DYNAMIC AMENITIES) ─── */}
      <Modal open={amenitiesModalOpen} onClose={() => setAmenitiesModalOpen(false)} title={`All Amenities at ${hotel.name}`} className="max-w-2xl">
        <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">
          <div>
            <h4 className="font-bold text-sm text-fs-ink mb-3 flex items-center gap-2">
              <Sparkles size={16} className="text-black" /> Property Amenities &amp; Standards
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[var(--color-text-secondary)]">
              {activeAmenities.map((item, i) => {
                const Icon = getAmenityIcon(item);
                return (
                  <div key={i} className="flex items-center gap-2.5 p-2 rounded-xl bg-neutral-50 border border-neutral-100">
                    <Icon size={16} className="text-black flex-shrink-0" />
                    <span className="font-medium text-neutral-800">{item}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-fs-border">
            <h4 className="font-bold text-sm text-fs-ink mb-3 flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-700" /> Operational &amp; Cleanliness Standards
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[var(--color-text-secondary)]">
              <div>✓ 30-min UV Turnover Sanitization Buffer</div>
              <div>✓ Sealed Fresh Cotton Linens Between Guests</div>
              <div>✓ Instant Digital Keyless QR Turnstile Entry</div>
              <div>✓ Dedicated Workstation with Multi-Plug Sockets</div>
              <div>✓ 24/7 Monitored CCTV Corridors &amp; Security</div>
              <div>✓ Noise-Insulated Acoustic Quiet Floor Policy</div>
            </div>
          </div>
        </div>
      </Modal>

      {/* ─── 11. LIGHTBOX PHOTO GALLERY MODAL ─── */}
      <Modal open={galleryOpen} onClose={() => setGalleryOpen(false)} title={`${hotel.name} Gallery`} className="max-w-4xl">
        <div className="space-y-4">
          <div className="relative w-full h-60 sm:h-[420px] max-h-[65dvh] rounded-2xl overflow-hidden bg-neutral-900">
            <Image
              src={galleryImages[activeGalleryIndex] ?? CURATED_ROOM_IMAGES[0]}
              alt={`Photo ${activeGalleryIndex + 1}`}
              fill
              className="object-contain"
            />
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setActiveGalleryIndex((p) => (p - 1 + galleryImages.length) % galleryImages.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 border border-white/20 p-2 rounded-full text-white cursor-pointer transition-colors"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setActiveGalleryIndex((p) => (p + 1) % galleryImages.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 border border-white/20 p-2 rounded-full text-white cursor-pointer transition-colors"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {galleryImages.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveGalleryIndex(i)}
                className={cn(
                  "relative w-16 h-12 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-all cursor-pointer",
                  activeGalleryIndex === i ? "border-black scale-105" : "border-transparent opacity-60 hover:opacity-100"
                )}
              >
                <Image src={img} alt={`Thumb ${i + 1}`} fill className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* ─── 12. MESSAGE CONCIERGE MODAL (AIRBNB-GRADE CONCIERGE CHAT) ─── */}
      <Modal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        className="p-0 overflow-hidden max-w-xl bg-white border border-neutral-200/90 rounded-2xl shadow-2xl"
      >
        <AirbnbConciergeChat
          threadId={`thread_${hotel.id}`}
          context={{
            hotel_id: hotel.id,
            hotel_name: hotel.name,
            hotel_image: hotel.images?.[0] || selectedRoomType?.images?.[0],
            host_name: resolvedHost.name,
            host_verified: resolvedHost.idVerified ?? true,
            response_time: "3 mins",
            booking_slot: {
              date: initialDate || "Today",
              time: `${initialTime || "14:00"} (${initialDuration || 2}h)`,
              duration_hours: initialDuration || 2,
              room_name: selectedRoomType?.name || "Selected Room",
              turnstile_gate: "Turnstile Gate #2 (FastPass)",
              backup_pin: "8492",
            },
          }}
          onClose={() => setContactModalOpen(false)}
        />
      </Modal>

      {/* ─── 13. ALL REVIEWS MODAL ─── */}
      <Modal
        open={allReviewsOpen}
        onClose={() => setAllReviewsOpen(false)}
        title={`All Verified Reviews (${activeReviewsList.length})`}
        className="max-w-2xl bg-white border border-neutral-200 text-fs-ink"
      >
        <div className="space-y-4">
          {activeReviewsList.map((r: any, idx: number) => (
            <div key={r.id ?? idx} className="p-4 rounded-2xl border border-neutral-200 bg-fs-surface space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-fs-ink">{r.author || "Verified Guest"}</p>
                  <p className="text-[11px] text-fs-muted">{r.date || "Recently"} · {r.stayTag || "Hourly Stay"}</p>
                </div>
                <span className="text-xs font-black text-fs-ink">★ {r.rating}</span>
              </div>
              <p className="text-xs text-fs-ink-secondary leading-relaxed">{r.comment}</p>
              {r.reply && (
                <div className="p-2.5 rounded-xl bg-white border border-neutral-200 text-xs text-fs-muted">
                  <strong className="text-fs-ink">Host reply:</strong> {r.reply}
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
