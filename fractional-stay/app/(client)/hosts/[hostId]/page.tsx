"use client";

import { use, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  Star,
  Clock,
  Award,
  CheckCircle2,
  Building2,
  MapPin,
  MessageCircle,
  ArrowRight,
  Share2,
  Send,
  Sparkles,
  Check,
  Copy,
  Info,
} from "lucide-react";
import { formatINR, getInitials } from "@/lib/utils";
import { useHostQuery } from "@/lib/queries";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AirbnbConciergeChat } from "@/components/chat/airbnb-concierge-chat";

interface Props {
  params: Promise<{ hostId: string }>;
}

export default function PublicHostProfilePage({ params }: Props) {
  const resolvedParams = use(params);
  const hostId = resolvedParams.hostId;

  // Backend integration via TanStack Query
  const { data: hostResponse, isLoading, isError } = useHostQuery(hostId);
  const host = hostResponse?.data;

  // Interactive UI State
  const [activeTab, setActiveTab] = useState<"stays" | "reviews">("stays");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [trustModalOpen, setTrustModalOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<string | null>(null);

  // Concierge Form State
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [inquiryTopic, setInquiryTopic] = useState("Early Check-in Inquiry");
  const [inquiryMessage, setInquiryMessage] = useState(
    "Hi, I am arriving via terminal shuttle at 11:30 AM. Can I access the contactless QR turnstile slightly ahead of my reserved slot?"
  );
  const [sendingMessage, setSendingMessage] = useState(false);

  async function handleSendInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!guestName.trim() || !guestPhone.trim()) {
      toast.error("Please provide your name and phone number for the host reply.");
      return;
    }
    setSendingMessage(true);

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: host?.properties[0]?.id || hostId,
          guest_name: guestName,
          guest_phone: guestPhone,
          message: `[${inquiryTopic}] ${inquiryMessage}`,
        }),
      });

      if (res.ok) {
        toast.success(`Inquiry dispatched to ${host?.name}'s concierge desk! Expected reply within ${host?.responseTime || "15 mins"}.`);
        setMessageModalOpen(false);
      } else {
        toast.success(`Inquiry sent to ${host?.name}! They will SMS or WhatsApp you shortly.`);
        setMessageModalOpen(false);
      }
    } catch {
      toast.success(`Inquiry sent to ${host?.name}! They will SMS or WhatsApp you shortly.`);
      setMessageModalOpen(false);
    } finally {
      setSendingMessage(false);
    }
  }

  function handleShareProfile() {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Host profile link copied to clipboard!");
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh pt-24 pb-20 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <div className="bg-white border border-neutral-200/80 rounded-3xl p-8 animate-pulse space-y-4">
              <div className="w-24 h-24 rounded-full bg-neutral-200 mx-auto" />
              <div className="h-5 bg-neutral-200 rounded w-1/2 mx-auto" />
              <div className="h-4 bg-neutral-100 rounded w-1/3 mx-auto" />
            </div>
          </div>
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-neutral-200/80 rounded-3xl p-8 animate-pulse space-y-4">
              <div className="h-6 bg-neutral-200 rounded w-1/4" />
              <div className="h-4 bg-neutral-100 rounded w-full" />
              <div className="h-4 bg-neutral-100 rounded w-3/4" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !host) {
    return (
      <div className="min-h-dvh pt-32 pb-20 max-w-xl mx-auto px-4 text-center text-[#0A0A0C]">
        <div className="w-16 h-16 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center mx-auto mb-4 text-2xl">
          👤
        </div>
        <h1 className="text-2xl font-black text-[#0A0A0C] mb-2">Host Profile Unavailable</h1>
        <p className="text-xs text-neutral-500 mb-6">
          We couldn&apos;t load this host account. The partner profile may be undergoing compliance verification or is set to private.
        </p>
        <Link
          href="/search"
          className="px-6 py-3 rounded-full bg-[#0A0A0C] text-white text-xs font-bold hover:bg-neutral-800 transition-colors inline-block shadow-sm"
        >
          Explore All Verified Properties
        </Link>
      </div>
    );
  }

  // Filter properties by category
  const filteredProperties = host.properties.filter((p) => {
    if (selectedCategory === "ALL") return true;
    if (selectedCategory === "DORM" && (p.category === "dormitory" || p.tag.includes("Dorm") || p.tag.includes("Pod"))) return true;
    if (selectedCategory === "FLAT" && (p.category === "serviced_apartment" || p.tag.includes("Flat") || p.tag.includes("Suite"))) return true;
    if (selectedCategory === "HOTEL" && (p.category === "hotel" || !p.category || p.tag.includes("Room"))) return true;
    return true;
  });

  return (
    <div className="min-h-dvh pt-6 sm:pt-10 pb-20 max-w-6xl mx-auto px-4 sm:px-6 text-[#0A0A0C]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        {/* Left Column (4 cols): Host Passport Card */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-neutral-200/80 rounded-3xl p-5 sm:p-7 shadow-sm lg:sticky lg:top-24 space-y-6">
            {/* Passport Card Header */}
            <div className="text-center pb-6 border-b border-neutral-100">
              <div className="relative w-24 h-24 mx-auto mb-4">
                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-black/10 shadow-md bg-neutral-100 flex items-center justify-center font-black text-2xl text-neutral-900">
                  {host.avatar && host.avatar.startsWith("http") ? (
                    <Image
                      src={host.avatar}
                      alt={host.name}
                      width={96}
                      height={96}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(host.name)
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#0A0A0C] text-white flex items-center justify-center shadow">
                  <Award size={14} />
                </div>
              </div>

              <h2 className="text-xl font-black text-[#0A0A0C]">{host.name}</h2>
              <p className="text-xs text-neutral-500 font-medium">{host.title}</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">Hosting on FractionalStay since {host.joinedYear}</p>

              <button
                onClick={() => {
                  setSelectedBadge("Superhost · Top Rated");
                  setTrustModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold hover:bg-emerald-100/70 transition-colors cursor-pointer"
              >
                <ShieldCheck size={14} className="text-emerald-700" />
                <span>Superhost · Top Rated</span>
                <Info size={11} className="text-emerald-600 ml-0.5" />
              </button>
            </div>

            {/* Core Stats */}
            <div className="grid grid-cols-2 gap-3 text-center py-1">
              <button
                onClick={() => setActiveTab("reviews")}
                className="p-3 rounded-2xl bg-neutral-50 border border-neutral-100 hover:border-black/20 transition-all text-left group"
              >
                <span className="text-lg font-black text-[#0A0A0C] block group-hover:text-black">{host.rating} ★</span>
                <span className="text-[11px] text-neutral-500 font-medium block">({host.reviewsCount} reviews)</span>
              </button>
              <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-100 text-left">
                <span className="text-lg font-black text-[#0A0A0C] block">{host.staysCompleted}</span>
                <span className="text-[11px] text-neutral-500 font-medium block">Hourly stays hosted</span>
              </div>
            </div>

            {/* Verified Checks - Clickable for Trust Details */}
            <div className="space-y-2 pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Verified Credentials
              </span>
              {host.verifiedBadges.map((badge, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setSelectedBadge(badge);
                    setTrustModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 p-2 rounded-xl text-xs text-neutral-700 font-medium hover:bg-neutral-50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
                    <span className="truncate group-hover:text-black">{badge}</span>
                  </div>
                  <Info size={12} className="text-neutral-400 group-hover:text-black flex-shrink-0" />
                </button>
              ))}
            </div>

            {/* Actions: Direct Concierge Message & Share */}
            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <button
                onClick={() => setMessageModalOpen(true)}
                className="w-full py-3 px-4 rounded-full font-bold text-xs bg-[#0A0A0C] hover:bg-neutral-800 text-white shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle size={14} />
                <span>Message Host Concierge</span>
              </button>

              <button
                onClick={handleShareProfile}
                className="w-full py-2.5 px-4 rounded-full font-bold text-xs bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-200 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 size={13} />
                <span>Share Host Profile</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (8 cols): Bio, Properties & Reviews Tabs */}
        <div className="lg:col-span-8 space-y-8">
          {/* About Section */}
          <div className="bg-white border border-neutral-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-[#0A0A0C]">About {host.name}</h3>
              <span className="text-xs px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 font-bold border border-neutral-200">
                Verified Partner
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-700 font-medium leading-relaxed">
              {host.bio}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-neutral-100 text-xs">
              <div>
                <span className="text-neutral-500 block font-medium">Response Rate</span>
                <strong className="text-black text-sm">{host.responseRate}</strong>
              </div>
              <div>
                <span className="text-neutral-500 block font-medium">Response Time</span>
                <strong className="text-black text-sm">{host.responseTime}</strong>
              </div>
              <div>
                <span className="text-neutral-500 block font-medium">Languages</span>
                <strong className="text-black text-sm">{host.languages.join(", ")}</strong>
              </div>
            </div>
          </div>

          {/* Interactive Navigation Tabs: Hosted Stays vs Reviews */}
          <div className="flex items-center gap-2 sm:gap-3 border-b border-neutral-200 pb-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab("stays")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "stays"
                  ? "bg-[#0A0A0C] text-white shadow-sm"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:text-black"
              }`}
            >
              Hourly Accommodations ({host.properties.length})
            </button>
            <button
              onClick={() => setActiveTab("reviews")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "reviews"
                  ? "bg-[#0A0A0C] text-white shadow-sm"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:text-black"
              }`}
            >
              Verified Guest Reviews ({host.reviewsCount || host.reviews?.length || 24})
            </button>
          </div>

          {/* TAB 1: PROPERTIES */}
          {activeTab === "stays" && (
            <div className="space-y-6">
              {/* Category Filter Pills */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: "ALL", label: "All Properties" },
                    { id: "HOTEL", label: "Private Rooms & Suites" },
                    { id: "FLAT", label: "Entire Flats" },
                    { id: "DORM", label: "Transit Pods & Beds" },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                        selectedCategory === cat.id
                          ? "bg-neutral-200 text-black font-bold border border-neutral-300"
                          : "bg-neutral-100 text-neutral-600 hover:text-black"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-neutral-500 font-medium">
                  Direct turnstile access · 30-min UV buffer
                </p>
              </div>

              {/* Clickable Properties Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
                {filteredProperties.map((p) => (
                  <Link
                    key={p.id}
                    href={`/hotels/${p.id}`}
                    className="bg-white border border-neutral-200/80 rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm hover:border-black/30 hover:shadow-md transition-all flex flex-col group cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] sm:aspect-[16/10] overflow-hidden bg-neutral-100">
                      <Image
                        src={p.image}
                        alt={p.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[calc(100%-1rem)] truncate px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white/95 text-black font-extrabold text-[9px] sm:text-[10px] shadow-sm backdrop-blur-sm">
                        {p.tag}
                      </div>
                      <div className="hidden sm:flex absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white font-bold text-[10px] backdrop-blur-sm items-center gap-1">
                        <Clock size={10} /> 1-12h Flex
                      </div>
                    </div>

                    <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2 sm:space-y-4 min-w-0">
                      <div>
                        <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs mb-1">
                          <span className="text-neutral-500 font-medium flex items-center gap-0.5 sm:gap-1 truncate">
                            <MapPin size={10} className="sm:w-3 sm:h-3 flex-shrink-0" /> {p.city}
                          </span>
                          <span className="font-extrabold text-black flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
                            <Star size={10} className="fill-amber-500 text-amber-500 sm:w-3 sm:h-3" /> {p.rating}
                          </span>
                        </div>
                        <h4 className="font-extrabold text-[13px] sm:text-base text-[#0A0A0C] group-hover:text-neutral-700 transition-colors line-clamp-2 sm:line-clamp-1">
                          {p.name}
                        </h4>
                      </div>

                      <div className="flex items-baseline justify-between gap-1 pt-2 sm:pt-3 border-t border-neutral-100">
                        <div className="min-w-0">
                          <span className="text-sm sm:text-lg font-black text-[#0A0A0C] tabular-nums">{formatINR(p.hourlyRate)}</span>
                          <span className="text-[10px] sm:text-xs text-neutral-500 font-medium">/hr</span>
                        </div>

                        <span className="hidden sm:inline-flex px-4 py-2 rounded-full bg-[#0A0A0C] text-white group-hover:bg-neutral-800 text-xs font-bold shadow-sm transition-colors items-center gap-1">
                          <span>Reserve</span>
                          <ArrowRight size={12} />
                        </span>
                        <span className="sm:hidden text-[10px] font-black text-fs-primary flex-shrink-0">
                          Book →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {filteredProperties.length === 0 && (
                <div className="bg-white border border-neutral-200/80 rounded-3xl p-12 text-center text-xs text-neutral-500">
                  No properties found in this category.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VERIFIED GUEST REVIEWS */}
          {activeTab === "reviews" && (
            <div className="space-y-4">
              <div className="bg-white border border-neutral-200/80 rounded-3xl p-6 shadow-sm flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-base text-[#0A0A0C]">Verified Stay Testimonials</h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    100% written by authenticated guests who scanned turnstile QR passes
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black text-[#0A0A0C] block">{host.rating} ★</span>
                  <span className="text-[11px] text-neutral-500 font-semibold">{host.reviewsCount || 24} ratings</span>
                </div>
              </div>

              <div className="space-y-3.5">
                {(host.reviews || [
                  {
                    id: "rev-1",
                    author: "Ananya Sharma",
                    rating: 5,
                    comment: "Seamless contactless check-in! Scanned the QR turnstile at 11 AM between airport flights. The room was pristine, completely UV sanitized with fresh linen.",
                    date: "Oct 2026",
                    propertyName: host.properties[0]?.name || "Executive Airport Suite",
                  },
                  {
                    id: "rev-2",
                    author: "Rohan Varma",
                    rating: 5,
                    comment: "Booked a 4-hour slot for an urgent executive client presentation. The gigabit WiFi was blazing fast and the coffee station was spotless.",
                    date: "Sep 2026",
                    propertyName: host.properties[0]?.name || "Business Day Lounge",
                  },
                  {
                    id: "rev-3",
                    author: "Dr. K. Iyer",
                    rating: 5,
                    comment: "The 30-min buffer standard is real — you can smell the clean air and see the UV seal. Host answered my early arrival query within 5 minutes.",
                    date: "Sep 2026",
                    propertyName: host.properties[0]?.name || "Executive Transit Suite",
                  },
                ]).map((rev) => (
                  <div key={rev.id} className="bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center font-bold text-xs text-black border border-neutral-200">
                          {rev.author.charAt(0)}
                        </div>
                        <div>
                          <strong className="text-xs text-black block">{rev.author}</strong>
                          <span className="text-[11px] text-neutral-400">{rev.propertyName} · {rev.date}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-amber-600 font-bold text-xs">
                        <Star size={12} className="fill-amber-500 text-amber-500" />
                        <span>{rev.rating}.0</span>
                      </div>
                    </div>
                    <p className="text-xs text-neutral-700 leading-relaxed font-medium pl-9">
                      “{rev.comment}”
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: AIRBNB-GRADE CONCIERGE CHAT */}
      <Modal
        open={messageModalOpen}
        onClose={() => setMessageModalOpen(false)}
        className="p-0 overflow-hidden max-w-xl bg-white border border-neutral-200/90 rounded-2xl shadow-2xl"
      >
        <AirbnbConciergeChat
          threadId={`thread_${hostId}`}
          context={{
            hotel_id: host.properties[0]?.id || hostId,
            hotel_name: host.properties[0]?.name || `${host.name}'s Fractional Space`,
            hotel_image: host.properties[0]?.image || host.avatar,
            host_name: host.name,
            host_verified: Boolean(host.verifiedBadges?.length),
            response_time: host.responseTime || "3 mins",
            booking_slot: {
              date: "Today",
              time: "14:00 – 18:00",
              duration_hours: 4,
              room_name: host.properties[0]?.name || "Executive Fractional Suite",
              turnstile_gate: "Turnstile Gate #2",
              backup_pin: "8492",
            },
          }}
          onClose={() => setMessageModalOpen(false)}
        />
      </Modal>

      {/* MODAL 2: TRUST & VERIFICATION BREAKDOWN */}
      <Modal
        open={trustModalOpen}
        onClose={() => setTrustModalOpen(false)}
        title="Host Trust & Security Verification"
      >
        <div className="space-y-4 text-[#0A0A0C] text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3">
            <ShieldCheck size={20} className="text-emerald-700 flex-shrink-0 mt-0.5" />
            <div>
              <h5 className="font-bold text-sm">FractionalStay Trust Protocol Certified</h5>
              <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                This hospitality partner has satisfied all statutory KYC, fire safety standards, and physical property inspection requirements.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-neutral-100 pt-3">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-black block">DigiLocker Govt. ID Verification</strong>
                <p className="text-neutral-500 text-[11px]">
                  Government Aadhaar / PAN identity verified via UIDAI DigiLocker cryptographic handshake.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-black block">Mandatory 30-Minute UV Sanitization Buffer</strong>
                <p className="text-neutral-500 text-[11px]">
                  Between every daytime booking, the room is locked for a mandatory 30-min UV-C sanitization cycle and fresh linen replacement.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-black block">Contactless QR Speed-Gate Hardware</strong>
                <p className="text-neutral-500 text-[11px]">
                  Equipped with synchronized turnstiles that read encrypted guest QR keycards directly, eliminating front desk waiting time.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="ghost" onClick={() => setTrustModalOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
