"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fadeUp, staggerChildren } from "@/lib/motion";
import {
  Building2,
  MapPin,
  Phone,
  FileText,
  Check,
  Bed,
  Home,
  Hotel,
  ShieldCheck,
  Clock,
  Sparkles,
  Bath,
  Users,
  Info,
  ChevronRight,
  Wifi,
  Zap,
  Droplets,
  Tv,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";

const steps = [
  "Host Identity",
  "Property Type",
  "Inventory & Rates",
  "Verification & Amenities",
  "Under Review"
];

const orgSchema = z.object({
  org_name: z.string().min(2, "Business or Host Organization name is required"),
  host_name: z.string().min(2, "Host full name is required"),
  phone: z.string().min(10, "Valid 10-digit phone number is required"),
  gstin: z.string().optional(),
  id_number: z.string().optional(),
});

type OrgData = z.infer<typeof orgSchema>;

const RANCHI_LOCALITIES = [
  { name: "Lalpur / Circular Rd", tag: "Student & Coaching Hub" },
  { name: "Morabadi", tag: "Residential & Family Flats" },
  { name: "Bariatu / RIMS", tag: "Hospital Transit" },
  { name: "Ranchi Station / Chutia", tag: "Railway Transit" },
  { name: "Doranda / Hinoo", tag: "Airport Corridor" },
  { name: "Kanke Road", tag: "Quiet Stays" },
];

export default function HotelOnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Property Details State
  const [category, setCategory] = useState<"dormitory" | "serviced_apartment" | "hotel">("dormitory");
  const [propertyName, setPropertyName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Ranchi");
  const [state, setState] = useState("Jharkhand");
  const [pincode, setPincode] = useState("834001");
  const [description, setDescription] = useState("");

  // Dorm-specific / Flat-specific Inventory State
  const [dormBedCount, setDormBedCount] = useState(6);
  const [sharedBathrooms, setSharedBathrooms] = useState(3);
  const [genderPolicy, setGenderPolicy] = useState<"MIXED" | "MALE_ONLY" | "FEMALE_ONLY">("MALE_ONLY");
  const [dormRate3h, setDormRate3h] = useState("199");
  const [dormRate6h, setDormRate6h] = useState("349");
  const [dormRate12h, setDormRate12h] = useState("599");

  // Flat-specific Inventory State
  const [flatBhk, setFlatBhk] = useState("2BHK");
  const [flatBathrooms, setFlatBathrooms] = useState(2);
  const [flatCapacity, setFlatCapacity] = useState(4);
  const [flatRate6h, setFlatRate6h] = useState("1199");
  const [flatRate12h, setFlatRate12h] = useState("1899");
  const [flatRate24h, setFlatRate24h] = useState("2499");

  // Hotel-specific State
  const [hotelRoomCount, setHotelRoomCount] = useState(10);
  const [hotelRoomRate, setHotelRoomRate] = useState("499");

  // Amenities & Verification
  const [amenities, setAmenities] = useState<string[]>([
    "High-speed WiFi",
    "Power Backup / Inverter",
    "Hot Water Geyser",
    "RO Drinking Water",
  ]);
  const [documentType, setDocumentType] = useState("Electricity Bill / Consumer No.");
  const [docRefNumber, setDocRefNumber] = useState("");

  const orgForm = useForm<OrgData>({
    resolver: zodResolver(orgSchema),
    defaultValues: {
      phone: "+91 ",
    },
  });

  // ── Step 0: Save Organization ─────────────────────────────────────────
  async function submitOrg(data: OrgData) {
    setLoading(true);
    try {
      const res = await fetch("/api/hotel/onboarding/org", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_name: data.org_name,
          gstin: data.gstin,
          phone: data.phone,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save organization.");
        return;
      }

      setOrgId(json.orgId);
      toast.success("Host identity & business profile registered!");
      setStep(1);
    } catch (err: any) {
      toast.error("Network error — please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  // ── Step 1 to 2: Proceed with Property Type & Location ────────────────
  function proceedToInventory() {
    if (!propertyName.trim() || propertyName.trim().length < 3) {
      toast.error("Please enter a valid property name (minimum 3 characters).");
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      toast.error("Please enter a complete address.");
      return;
    }
    setStep(2);
  }

  // ── Step 2 to 3: Proceed to Amenities & Verification ──────────────────
  function proceedToVerification() {
    setStep(3);
  }

  // ── Step 3: Final Submit for Super Admin Approval ─────────────────────
  async function submitFinalListing() {
    if (!orgId) {
      toast.error("Organization profile missing. Please return to Step 1.");
      return;
    }

    setLoading(true);

    try {
      // Determine inventory payload based on property type
      let inventoryPayload = {};
      if (category === "dormitory") {
        inventoryPayload = {
          unit_type: "BED",
          unit_name: `${genderPolicy === "MALE_ONLY" ? "Male" : genderPolicy === "FEMALE_ONLY" ? "Female" : "Mixed"} Bunk Bed`,
          total_units: dormBedCount,
          bathrooms_count: sharedBathrooms,
          base_hourly_rate: Number(dormRate3h) || 199,
          min_hours: 1,
          max_hours: 24,
        };
      } else if (category === "serviced_apartment") {
        inventoryPayload = {
          unit_type: "ENTIRE_FLAT",
          unit_name: `${flatBhk} Entire Furnished Flat`,
          total_units: 1,
          bathrooms_count: flatBathrooms,
          capacity: flatCapacity,
          base_hourly_rate: Math.round((Number(flatRate6h) || 1199) / 6),
          min_hours: 3,
          max_hours: 24,
        };
      } else {
        inventoryPayload = {
          unit_type: "ROOM",
          unit_name: "Deluxe Private Room",
          total_units: hotelRoomCount,
          bathrooms_count: 1,
          base_hourly_rate: Number(hotelRoomRate) || 499,
          min_hours: 1,
          max_hours: 24,
        };
      }

      const res = await fetch("/api/hotel/onboarding/hotel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: orgId,
          hotel_name: propertyName,
          category,
          address,
          city,
          state,
          pincode,
          description: description || `${category.toUpperCase()} accommodation in ${city}, Jharkhand with verified amenities.`,
          gender_policy: category === "dormitory" ? genderPolicy : "MIXED",
          amenities,
          verification_documents: docRefNumber ? [`${documentType}: ${docRefNumber}`] : [],
          inventory: inventoryPayload,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to submit property for approval.");
        return;
      }

      toast.success("Listing submitted for Super Admin verification!");
      setStep(4);
    } catch (err: any) {
      toast.error("Failed to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function toggleAmenity(name: string) {
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  }

  return (
    <div className="min-h-dvh pb-16 flex flex-col items-center bg-fs-surface text-fs-ink">
      {/* Minimal Wizard Top Bar */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-fs-border sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-fs-primary flex items-center justify-center flex-shrink-0">
              <Clock size={14} className="text-white" />
            </div>
            <span className="font-extrabold text-sm tracking-tight text-fs-ink truncate">
              <span className="text-fs-primary">Fractional</span>Stay Partner
            </span>
          </Link>
          <Link
            href="/hotel/dashboard"
            className="text-xs font-bold text-fs-muted hover:text-fs-ink px-3 py-1.5 rounded-lg hover:bg-fs-surface transition-colors whitespace-nowrap flex-shrink-0"
          >
            Save &amp; Exit
          </Link>
        </div>
      </header>

      <div className="w-full max-w-2xl px-3 sm:px-4 pt-6 sm:pt-10 z-10">

        {/* Stepper Header */}
        <div className="mb-6 sm:mb-8 space-y-2">
          <div className="flex items-center justify-between overflow-x-auto no-scrollbar pb-1">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    i < step
                      ? "bg-fs-success text-white shadow-sm"
                      : i === step
                      ? "border-2 border-fs-primary text-fs-primary bg-white font-black shadow-sm"
                      : "border border-fs-border text-fs-subtle bg-white"
                  }`}
                >
                  {i < step ? <Check size={13} className="text-white" /> : i + 1}
                </div>
                <span
                  className={`text-xs font-medium mr-1 hidden md:inline whitespace-nowrap ${
                    i === step ? "text-fs-ink font-semibold" : "text-fs-muted"
                  }`}
                >
                  {s}
                </span>
                {i < steps.length - 1 && (
                  <div
                    className={`w-6 sm:w-10 h-0.5 transition-all ${
                      i < step ? "bg-emerald-600" : "bg-neutral-200"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <p className="md:hidden text-xs font-bold text-fs-ink text-center">
            Step {step + 1} of {steps.length} · <span className="text-fs-primary">{steps[step]}</span>
          </p>
        </div>

        <AnimatePresence mode="wait">
          {/* ── Step 0: Host & Org Identity ────────────────────────────── */}
          {step === 0 && (
            <motion.div key="step-0" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-neutral-200/90 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <Building2 size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">Host & Business Details</h2>
                    <p className="text-xs text-neutral-500">
                      Step 1 of 5: Tell us who owns and operates this property.
                    </p>
                  </div>
                </div>

                <div className="mt-4 p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 mb-6">
                  <ShieldCheck size={16} className="text-amber-700 mt-0.5 flex-shrink-0" />
                  <span>
                    <strong>Host Verification:</strong> To protect guests and property owners in Ranchi, all hosts are verified by Super Admin before properties go live.
                  </span>
                </div>

                <form onSubmit={orgForm.handleSubmit(submitOrg)} className="space-y-4">
                  <Input
                    id="host_name"
                    label="Host / Owner Full Name"
                    placeholder="e.g. Ramesh Kumar Verma"
                    error={orgForm.formState.errors.host_name?.message}
                    {...orgForm.register("host_name")}
                  />
                  <Input
                    id="org_name"
                    label="Business / Stay Entity Name"
                    placeholder="e.g. Verma Hospitality & Stays"
                    error={orgForm.formState.errors.org_name?.message}
                    {...orgForm.register("org_name")}
                  />
                  <Input
                    id="phone"
                    label="Primary WhatsApp / Contact Phone"
                    placeholder="+91 98765 43210"
                    error={orgForm.formState.errors.phone?.message}
                    {...orgForm.register("phone")}
                  />
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <Input
                      id="gstin"
                      label="GSTIN (optional for flats/dorms)"
                      placeholder="20AAAAA0000A1Z5"
                      {...orgForm.register("gstin")}
                    />
                    <Input
                      id="id_number"
                      label="Aadhaar / PAN Last 4 Digits (optional)"
                      placeholder="e.g. 5432"
                      {...orgForm.register("id_number")}
                    />
                  </div>

                  <Button
                    type="submit"
                    fullWidth
                    loading={loading}
                    className="mt-4 bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                  >
                    Save Host Profile & Next →
                  </Button>
                </form>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 1: Property Type & Location ───────────────────────── */}
          {step === 1 && (
            <motion.div key="step-1" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-neutral-200/90 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <MapPin size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">Choose Property Type & Location</h2>
                    <p className="text-xs text-fs-muted">
                      Step 2 of 5: Select how you want to rent your space.
                    </p>
                  </div>
                </div>

                {/* 3 Style Selector Cards — all 3 side-by-side */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3 my-4 sm:my-5">
                  <button
                    type="button"
                    onClick={() => setCategory("dormitory")}
                    className={`p-2.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all text-left flex flex-col ${
                      category === "dormitory"
                        ? "border-fs-primary bg-fs-primary-soft/40 shadow-sm"
                        : "border-fs-border hover:border-fs-border-strong bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                      <Bed size={18} className={`sm:w-[22px] sm:h-[22px] ${category === "dormitory" ? "text-fs-primary" : "text-fs-subtle"}`} />
                      {category === "dormitory" && <CheckCircle2 size={14} className="text-fs-primary flex-shrink-0" />}
                    </div>
                    <h4 className="font-bold text-[11px] sm:text-sm text-fs-ink leading-tight">Dormitory</h4>
                    <p className="text-[10px] sm:text-xs text-fs-muted mt-0.5 sm:mt-1 leading-snug line-clamp-2">
                      Per-bed hourly stays.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCategory("serviced_apartment")}
                    className={`p-2.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all text-left flex flex-col ${
                      category === "serviced_apartment"
                        ? "border-fs-primary bg-fs-primary-soft/40 shadow-sm"
                        : "border-fs-border hover:border-fs-border-strong bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                      <Home size={18} className={`sm:w-[22px] sm:h-[22px] ${category === "serviced_apartment" ? "text-fs-primary" : "text-fs-subtle"}`} />
                      {category === "serviced_apartment" && <CheckCircle2 size={14} className="text-fs-primary flex-shrink-0" />}
                    </div>
                    <h4 className="font-bold text-[11px] sm:text-sm text-fs-ink leading-tight">Flat / Apt</h4>
                    <p className="text-[10px] sm:text-xs text-fs-muted mt-0.5 sm:mt-1 leading-snug line-clamp-2">
                      Entire 1–3BHK unit.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCategory("hotel")}
                    className={`p-2.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all text-left flex flex-col ${
                      category === "hotel"
                        ? "border-fs-primary bg-fs-primary-soft/40 shadow-sm"
                        : "border-fs-border hover:border-fs-border-strong bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5 sm:mb-2">
                      <Hotel size={18} className={`sm:w-[22px] sm:h-[22px] ${category === "hotel" ? "text-fs-primary" : "text-fs-subtle"}`} />
                      {category === "hotel" && <CheckCircle2 size={14} className="text-fs-primary flex-shrink-0" />}
                    </div>
                    <h4 className="font-bold text-[11px] sm:text-sm text-fs-ink leading-tight">Hotel</h4>
                    <p className="text-[10px] sm:text-xs text-fs-muted mt-0.5 sm:mt-1 leading-snug line-clamp-2">
                      Private rooms &amp; desk.
                    </p>
                  </button>
                </div>

                {/* Form fields */}
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      Property Name *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                      placeholder={
                        category === "dormitory"
                          ? "e.g. Lalpur Student Pods & Dorms"
                          : category === "serviced_apartment"
                          ? "e.g. Morabadi Greenview 2BHK Homestay"
                          : "e.g. Ranchi Residency Grand"
                      }
                      value={propertyName}
                      onChange={(e) => setPropertyName(e.target.value)}
                    />
                  </div>

                  {/* Quick Ranchi Localities Picker */}
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                      Popular Ranchi Hubs (click to auto-fill address):
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {RANCHI_LOCALITIES.map((loc) => (
                        <button
                          key={loc.name}
                          type="button"
                          onClick={() => {
                            setAddress(`Near ${loc.name}, Ranchi`);
                            setCity("Ranchi");
                          }}
                          className="px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-medium border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 inline-flex items-center gap-1 transition-all text-left cursor-pointer max-w-full"
                        >
                          <MapPin size={11} className="text-neutral-500 flex-shrink-0" />
                          <span className="truncate">{loc.name}</span>
                          <span className="hidden sm:inline text-[10px] text-neutral-400">({loc.tag})</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      Full Street Address *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                      placeholder="e.g. 2nd Floor, Hari Om Tower Road, Near Lalpur Chowk"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">City</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">State</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">Pincode</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      Property Description (optional)
                    </label>
                    <textarea
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-xs resize-none focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                      placeholder="e.g. Spacious, quiet place ideal for exam preparation with 24/7 power backup and RO water..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-3">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setStep(0)}
                      className="w-full sm:w-auto bg-neutral-100 border border-neutral-200 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                    >
                      ← Back
                    </Button>
                    <Button
                      type="button"
                      fullWidth
                      onClick={proceedToInventory}
                      className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                    >
                      Configure Inventory &amp; Rates →
                    </Button>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 2: Inventory & Hourly Slot Tariffs ────────────────── */}
          {step === 2 && (
            <motion.div key="step-2" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-fs-border shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <Clock size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">
                      {category === "dormitory"
                        ? "Dorm Corridor & Bed Setup"
                        : category === "serviced_apartment"
                        ? "Flat & Private Unit Setup"
                        : "Hotel Rooms & Hourly Rates"}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Step 3 of 5: Set up capacity, washrooms, and your hourly stay rates.
                    </p>
                  </div>
                </div>

                {/* Dormitory Specific Flow */}
                {category === "dormitory" && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl text-xs text-indigo-950 flex items-start gap-2">
                      <Bed size={16} className="text-indigo-600 mt-0.5 flex-shrink-0" />
                      <span>
                        <strong>Dorm Corridor Model:</strong> Guests book an individual clean bed. Each bed gets a private locker and access to shared washrooms.
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Total Beds in Corridor
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={dormBedCount}
                          onChange={(e) => setDormBedCount(Number(e.target.value))}
                        />
                        <p className="text-[11px] text-neutral-400 mt-0.5">e.g. 6 Bunk Beds</p>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Shared Bathrooms Count
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={sharedBathrooms}
                          onChange={(e) => setSharedBathrooms(Number(e.target.value))}
                        />
                        <p className="text-[11px] text-neutral-400 mt-0.5">e.g. 3-4 Washrooms</p>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                        Gender Rule for this Dorm
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {[
                          { id: "MALE_ONLY", label: "Male Only" },
                          { id: "FEMALE_ONLY", label: "Female Only" },
                          { id: "MIXED", label: "Mixed Dorm" },
                        ].map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setGenderPolicy(g.id as any)}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                              genderPolicy === g.id
                                ? "bg-black text-white border-black"
                                : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2">
                      <label className="text-xs font-semibold text-neutral-800 block mb-2">
                        Per-Bed Hourly Slot Tariffs (₹)
                      </label>
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">3-Hour Slot (Freshen Up)</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={dormRate3h}
                              onChange={(e) => setDormRate3h(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">6-Hour Slot (Exam / Nap)</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={dormRate6h}
                              onChange={(e) => setDormRate6h(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">12-Hour Slot (Day Stay)</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={dormRate12h}
                              onChange={(e) => setDormRate12h(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Flat / Apartment Specific Flow */}
                {category === "serviced_apartment" && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-emerald-50/60 border border-emerald-100 rounded-xl text-xs text-emerald-950 flex items-start gap-2">
                      <Home size={16} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                      <span>
                        <strong>Airbnb-Style Private Flat:</strong> Guest books the entire private unit. Suitable for families, corporate teams, and long rests.
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Configuration
                        </label>
                        <select
                          value={flatBhk}
                          onChange={(e) => setFlatBhk(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                        >
                          <option value="1BHK">1 BHK Flat</option>
                          <option value="2BHK">2 BHK Flat</option>
                          <option value="3BHK">3 BHK Flat</option>
                          <option value="Studio">Studio Apartment</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Private Bathrooms
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={flatBathrooms}
                          onChange={(e) => setFlatBathrooms(Number(e.target.value))}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Max Guests
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={flatCapacity}
                          onChange={(e) => setFlatCapacity(Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <label className="text-xs font-semibold text-neutral-800 block mb-2">
                        Entire Flat Hourly & Daily Rates (₹)
                      </label>
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">6-Hour Daytime Pass</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={flatRate6h}
                              onChange={(e) => setFlatRate6h(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">12-Hour Full Day</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={flatRate12h}
                              onChange={(e) => setFlatRate12h(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">24-Hour Overnight</span>
                          <div className="flex items-center justify-center mt-1">
                            <span className="text-xs text-neutral-400 font-bold mr-1">₹</span>
                            <input
                              type="number"
                              className="w-full max-w-[120px] text-center font-bold text-sm bg-white border border-neutral-200 rounded-lg px-2 py-1.5"
                              value={flatRate24h}
                              onChange={(e) => setFlatRate24h(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Hotel Specific Flow */}
                {category === "hotel" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Total Rooms in Inventory
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={hotelRoomCount}
                          onChange={(e) => setHotelRoomCount(Number(e.target.value))}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">
                          Base Hourly Tariff (₹ / hr)
                        </label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                          value={hotelRoomRate}
                          onChange={(e) => setHotelRoomRate(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-5">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setStep(1)}
                    className="w-full sm:w-auto bg-neutral-100 border border-neutral-200 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                  >
                    ← Back
                  </Button>
                  <Button
                    type="button"
                    fullWidth
                    onClick={proceedToVerification}
                    className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                  >
                    Verification &amp; Amenities →
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 3: Verification Docs & Amenities ─────────────────── */}
          {step === 3 && (
            <motion.div key="step-3" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-fs-border shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <ShieldCheck size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">Verification & Safety Amenities</h2>
                    <p className="text-xs text-neutral-500">
                      Step 4 of 5: Required proof and guest safety standards.
                    </p>
                  </div>
                </div>

                {/* Ranchi Specific Reality Note */}
                <div className="my-4 p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl text-xs text-blue-900 flex items-start gap-2">
                  <Info size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
                  <span>
                    <strong>Why we verify:</strong> In Jharkhand, all commercial short-stays require host ownership or tenancy verification to keep neighbors and local authorities compliant.
                  </span>
                </div>

                {/* Verification Document Reference */}
                <div className="space-y-3 mb-5">
                  <label className="text-xs font-semibold text-neutral-800 block">
                    Property Ownership / Tenancy Proof *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      "Electricity Bill / Consumer No.",
                      "Holding Tax / Property Tax Receipt",
                      "Lease Agreement / Rent Deed",
                      "Hotel Trade License / Saral",
                    ].map((doc) => (
                      <button
                        key={doc}
                        type="button"
                        onClick={() => setDocumentType(doc)}
                        className={`p-2.5 rounded-lg text-left text-xs font-medium border transition-all ${
                          documentType === doc
                            ? "bg-black text-white border-black font-semibold"
                            : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                        }`}
                      >
                        {doc}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {documentType} Number / Reference ID *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                      placeholder="e.g. JBVNL Consumer # 102938472 or Trade License ID"
                      value={docRefNumber}
                      onChange={(e) => setDocRefNumber(e.target.value)}
                    />
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      Our moderation team cross-verifies this document before activating your property.
                    </p>
                  </div>
                </div>

                {/* Amenities Checklist */}
                <div>
                  <label className="text-xs font-semibold text-neutral-800 block mb-2">
                    Available Amenities at this Property:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { name: "High-speed WiFi", icon: Wifi },
                      { name: "Power Backup / Inverter", icon: Zap },
                      { name: "Hot Water Geyser", icon: Droplets },
                      { name: "RO Drinking Water", icon: Droplets },
                      { name: "Air Conditioning (AC)", icon: Sparkles },
                      { name: "CCTV in Corridor / Entrance", icon: ShieldCheck },
                      { name: "Clean Bedding Provided", icon: Bed },
                      { name: "Study / Work Table", icon: Tv },
                    ].map((amenity) => {
                      const Icon = amenity.icon;
                      const isSelected = amenities.includes(amenity.name);
                      return (
                        <button
                          key={amenity.name}
                          type="button"
                          onClick={() => toggleAmenity(amenity.name)}
                          className={`p-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer transition-all text-left ${
                            isSelected
                              ? "bg-fs-ink text-white border-fs-ink"
                              : "bg-white text-fs-ink-secondary border-fs-border hover:bg-fs-surface"
                          }`}
                        >
                          <Icon size={14} className={`flex-shrink-0 ${isSelected ? "text-white" : "text-fs-muted"}`} />
                          <span>{amenity.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-6">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setStep(2)}
                    className="w-full sm:w-auto bg-neutral-100 border border-neutral-200 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                  >
                    ← Back
                  </Button>
                  <Button
                    type="button"
                    fullWidth
                    loading={loading}
                    onClick={submitFinalListing}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm cursor-pointer"
                  >
                    Submit for Verification
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 4: Submission Confirmation & Review State ────────── */}
          {step === 4 && (
            <motion.div key="step-4" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-neutral-200/90 shadow-sm text-center">
                <div className="w-16 h-16 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto mb-4">
                  <Clock size={30} className="text-amber-700 animate-pulse" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-3">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  STATUS: PENDING SUPER ADMIN APPROVAL
                </div>

                <h2 className="text-xl font-bold text-fs-ink mb-2">
                  Your Property is Under Review!
                </h2>

                <p className="text-xs text-fs-muted max-w-md mx-auto leading-relaxed mb-6">
                  Thank you for submitting <strong>{propertyName || "your space"}</strong>. To ensure safety, trust, and compliance in Ranchi, our Super Admin reviews each listing and its verification details.
                </p>

                <div className="p-4 bg-fs-surface border border-fs-border rounded-xl text-left max-w-md mx-auto text-xs space-y-2.5 mb-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                    <span className="text-fs-muted">Property Type:</span>
                    <span className="font-semibold capitalize">{category.replace("_", " ")}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                    <span className="text-fs-muted">Location:</span>
                    <span className="font-semibold sm:text-right">{address}, {city}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                    <span className="text-fs-muted">Inventory Units:</span>
                    <span className="font-semibold">
                      {category === "dormitory" ? `${dormBedCount} Beds (${genderPolicy})` : category === "serviced_apartment" ? `${flatBhk} Entire Flat` : `${hotelRoomCount} Rooms`}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5">
                    <span className="text-fs-muted">Document Submitted:</span>
                    <span className="font-semibold sm:text-right">{documentType}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 border-t border-fs-border pt-2">
                    <span className="text-fs-muted">Expected Approval Time:</span>
                    <span className="font-semibold text-fs-success">Within 2 Hours</span>
                  </div>
                </div>

                <Button
                  fullWidth
                  onClick={() => router.push("/hotel/dashboard")}
                  className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                >
                  Go to Partner Dashboard →
                </Button>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
