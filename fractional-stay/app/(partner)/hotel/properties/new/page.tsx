"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { fadeUp } from "@/lib/motion";
import {
  MapPin,
  Check,
  Bed,
  Home,
  Hotel,
  ShieldCheck,
  Clock,
  Sparkles,
  Wifi,
  Zap,
  Droplets,
  Tv,
  CheckCircle2,
  X,
} from "lucide-react";
import { toast } from "sonner";

const steps = [
  "Space Type & Location",
  "Inventory & Rates",
  "Amenities & Verification"
];

const RANCHI_LOCALITIES = [
  { name: "Lalpur / Circular Rd", tag: "Student & Coaching Hub" },
  { name: "Morabadi", tag: "Residential & Family Flats" },
  { name: "Bariatu / RIMS", tag: "Hospital Transit" },
  { name: "Ranchi Station / Chutia", tag: "Railway Transit" },
  { name: "Doranda / Hinoo", tag: "Airport Corridor" },
  { name: "Kanke Road", tag: "Quiet Stays" },
];

export default function NewPropertyPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // Property Identity
  const [category, setCategory] = useState<"dormitory" | "serviced_apartment" | "hotel">("dormitory");
  const [propertyName, setPropertyName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Ranchi");
  const [state, setState] = useState("Jharkhand");
  const [pincode, setPincode] = useState("834001");
  const [description, setDescription] = useState("");

  // Dorm-specific inventory
  const [dormBedCount, setDormBedCount] = useState(6);
  const [sharedBathrooms, setSharedBathrooms] = useState(3);
  const [genderPolicy, setGenderPolicy] = useState<"MIXED" | "MALE_ONLY" | "FEMALE_ONLY">("MALE_ONLY");
  const [dormRate3h, setDormRate3h] = useState("199");
  const [dormRate6h, setDormRate6h] = useState("349");
  const [dormRate12h, setDormRate12h] = useState("599");

  // Flat-specific inventory
  const [flatBhk, setFlatBhk] = useState("2BHK");
  const [flatBathrooms, setFlatBathrooms] = useState(2);
  const [flatCapacity, setFlatCapacity] = useState(4);
  const [flatRate6h, setFlatRate6h] = useState("1199");
  const [flatRate12h, setFlatRate12h] = useState("1899");
  const [flatRate24h, setFlatRate24h] = useState("2499");

  // Hotel-specific inventory
  const [hotelRoomCount, setHotelRoomCount] = useState(8);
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

  function proceedToInventory() {
    if (!propertyName.trim() || propertyName.trim().length < 3) {
      toast.error("Please enter a valid space name (minimum 3 characters).");
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      toast.error("Please enter a complete address.");
      return;
    }
    setStep(1);
  }

  async function submitNewProperty() {
    setLoading(true);
    try {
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
          unit_name: "Deluxe Suite",
          total_units: hotelRoomCount,
          bathrooms_count: 1,
          base_hourly_rate: Number(hotelRoomRate) || 499,
          min_hours: 1,
          max_hours: 24,
        };
      }

      const res = await fetch("/api/hotel/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_name: propertyName,
          category,
          address,
          city,
          state,
          pincode,
          description: description || `${category.toUpperCase()} accommodation in ${city}, Jharkhand.`,
          gender_policy: category === "dormitory" ? genderPolicy : "MIXED",
          amenities,
          verification_documents: docRefNumber ? [`${documentType}: ${docRefNumber}`] : [],
          inventory: inventoryPayload,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to create space.");
        return;
      }

      toast.success("New space submitted for Super Admin review!");
      router.push("/hotel/properties");
      router.refresh();
    } catch {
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
    <div className="min-h-dvh pt-6 sm:pt-12 pb-16 flex flex-col items-center px-3 sm:px-4 bg-fs-surface text-fs-ink">
      <div className="w-full max-w-2xl z-10">

        {/* Top Cancel & Title Bar */}
        <div className="flex items-start sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-fs-border">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-fs-muted uppercase tracking-wider">
              Multi-Property Host
            </span>
            <h1 className="text-lg sm:text-xl font-black text-fs-ink leading-tight">List Another Space or Dormitory</h1>
          </div>
          <Link
            href="/hotel/properties"
            aria-label="Cancel and return to properties"
            className="p-2 rounded-full border border-fs-border hover:bg-fs-border-subtle text-fs-ink-secondary transition-colors flex-shrink-0"
            title="Cancel and return to properties"
          >
            <X size={18} />
          </Link>
        </div>

        {/* Stepper Header */}
        <div className="mb-6 sm:mb-8 space-y-2">
          <div className="flex items-center justify-between overflow-x-auto no-scrollbar pb-1">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-2 flex-shrink-0">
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
                  className={`text-xs font-medium mr-2 hidden sm:inline whitespace-nowrap ${
                    i === step ? "text-fs-ink font-semibold" : "text-fs-muted"
                  }`}
                >
                  {s}
                </span>
                {i < steps.length - 1 && (
                  <div
                    className={`w-8 sm:w-16 h-0.5 transition-all ${
                      i < step ? "bg-fs-success" : "bg-fs-border"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <p className="sm:hidden text-xs font-bold text-fs-ink text-center">
            Step {step + 1} of {steps.length} · <span className="text-fs-primary">{steps[step]}</span>
          </p>
        </div>

        <AnimatePresence mode="wait">
          {/* ── Step 0: Space Type & Location ──────────────────────────── */}
          {step === 0 && (
            <motion.div key="step-0" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-fs-border shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <MapPin size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">Choose Space Style &amp; Address</h2>
                    <p className="text-xs text-fs-muted">
                      Step 1 of 3: Fast-track listing under your verified host entity.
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
                      Space Name *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                      placeholder={
                        category === "dormitory"
                          ? "e.g. Bariatu Hospital Transit Dorms"
                          : category === "serviced_apartment"
                          ? "e.g. Ashok Nagar 2BHK Corporate Suite"
                          : "e.g. City Centre Transit Hotel"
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
                      placeholder="e.g. 1st Floor, Near Bariatu Medical College Road"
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

                  <Button
                    type="button"
                    fullWidth
                    onClick={proceedToInventory}
                    className="mt-4 bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                  >
                    Configure Inventory &amp; Hourly Rates →
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 1: Inventory & Hourly Slot Tariffs ────────────────── */}
          {step === 1 && (
            <motion.div key="step-1" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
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
                        : "Hotel Inventory & Rates"}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Step 2 of 3: Define capacity and hourly slot prices.
                    </p>
                  </div>
                </div>

                {category === "dormitory" && (
                  <div className="space-y-4">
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
                          <span className="text-[11px] text-neutral-500 block font-medium">3-Hour (Freshen Up)</span>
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
                          <span className="text-[11px] text-neutral-500 block font-medium">6-Hour (Exam / Nap)</span>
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
                          <span className="text-[11px] text-neutral-500 block font-medium">12-Hour (Day Stay)</span>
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

                {category === "serviced_apartment" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div>
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">Configuration</label>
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
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">Bathrooms</label>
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
                        <label className="text-xs font-semibold text-neutral-700 block mb-1">Max Guests</label>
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
                        Entire Flat Hourly &amp; Daily Rates (₹)
                      </label>
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-center">
                          <span className="text-[11px] text-neutral-500 block font-medium">6-Hour Daytime</span>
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

                {category === "hotel" && (
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">Total Rooms</label>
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
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">Base Hourly Tariff (₹)</label>
                      <input
                        type="number"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-semibold"
                        value={hotelRoomRate}
                        onChange={(e) => setHotelRoomRate(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-5">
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
                    onClick={() => setStep(2)}
                    className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer"
                  >
                    Verification &amp; Amenities →
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* ── Step 2: Verification Docs & Submit ─────────────────────── */}
          {step === 2 && (
            <motion.div key="step-2" variants={fadeUp} initial="hidden" animate="visible" exit="hidden">
              <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 bg-white border-fs-border shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-fs-primary-soft flex items-center justify-center">
                    <ShieldCheck size={18} className="text-fs-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fs-ink">Safety Amenities &amp; Document Proof</h2>
                    <p className="text-xs text-neutral-500">
                      Step 3 of 3: Provide property proof for this specific address.
                    </p>
                  </div>
                </div>

                {/* Specific Address Document Reference */}
                <div className="space-y-3 my-4">
                  <label className="text-xs font-semibold text-neutral-800 block">
                    Proof of Tenancy / Ownership for this Space *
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
                      placeholder="e.g. JBVNL Consumer # 20394821 or Holding Tax ID"
                      value={docRefNumber}
                      onChange={(e) => setDocRefNumber(e.target.value)}
                    />
                  </div>
                </div>

                {/* Amenities */}
                <div className="pt-2">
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
                    onClick={() => setStep(1)}
                    className="w-full sm:w-auto bg-neutral-100 border border-neutral-200 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                  >
                    ← Back
                  </Button>
                  <Button
                    type="button"
                    fullWidth
                    loading={loading}
                    onClick={submitNewProperty}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm cursor-pointer"
                  >
                    Submit Space for Approval
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
