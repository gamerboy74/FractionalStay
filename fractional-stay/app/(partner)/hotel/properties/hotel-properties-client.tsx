"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { formatINR } from "@/lib/utils";
import {
  Building2,
  Plus,
  Bed,
  Home,
  Hotel,
  Clock,
  MapPin,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

interface PropertyItem {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  category: string;
  gender_policy?: string;
  is_active: boolean;
  approved_at: string | null;
  verification_status: string;
  admin_notes?: string | null;
  verification_documents?: string[];
  total_units: number;
  available_units: number;
  unit_type: string;
  base_hourly_rate: number;
  bathrooms_count: number;
}

interface Props {
  initialProperties: PropertyItem[];
  currentActiveHotelId: string;
}

export function HotelPropertiesClient({ initialProperties, currentActiveHotelId }: Props) {
  const router = useRouter();
  const [properties, setProperties] = useState<PropertyItem[]>(initialProperties);
  const [activeHotelId, setActiveHotelId] = useState(currentActiveHotelId);
  const [switching, setSwitching] = useState<string | null>(null);

  async function handleSwitchProperty(targetHotelId: string) {
    if (targetHotelId === activeHotelId) {
      router.push("/hotel/dashboard");
      return;
    }

    setSwitching(targetHotelId);
    try {
      const res = await fetch("/api/hotel/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotel_id: targetHotelId }),
      });

      if (res.ok) {
        setActiveHotelId(targetHotelId);
        toast.success("Switched active management space!");
        router.push("/hotel/dashboard");
        router.refresh();
      } else {
        toast.error("Failed to switch property.");
      }
    } catch {
      toast.error("Network error while switching space.");
    } finally {
      setSwitching(null);
    }
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-6xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink flex items-center gap-2.5">
            <Building2 size={24} className="text-fs-primary" />
            <span>My Properties &amp; Spaces</span>
          </h1>
          <p className="text-xs text-fs-muted mt-1">
            Manage your verified dormitories, homestay flats, and hotel suites across Ranchi from one account.
          </p>
        </div>

        <Link href="/hotel/properties/new" className="w-full sm:w-auto">
          <Button size="sm" className="w-full sm:w-auto justify-center bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer">
            <Plus size={15} />
            <span>List Another Space / Dorm</span>
          </Button>
        </Link>
      </motion.div>

      {/* Properties Cards Grid */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 gap-2.5 sm:gap-5">
        {properties.map((p) => {
          const isSelected = p.id === activeHotelId;
          const isApproved = p.is_active && p.verification_status === "APPROVED";
          const isPending = !p.approved_at || p.verification_status === "PENDING_VERIFICATION";

          return (
            <GlassCard
              key={p.id}
              padding="none"
              className={`p-3 sm:p-6 bg-white border-2 transition-all relative flex flex-col justify-between min-w-0 ${
                isSelected
                  ? "border-fs-primary shadow-md ring-1 ring-fs-primary/10"
                  : "border-fs-border hover:border-fs-border-strong shadow-xs"
              }`}
            >
              <div>
                {/* Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                  <div className="flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                    {p.category === "dormitory" ? (
                      <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap">
                        <Bed size={11} className="sm:w-[13px] sm:h-[13px]" /> Dorm
                      </span>
                    ) : p.category === "serviced_apartment" ? (
                      <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap">
                        <Home size={11} className="sm:w-[13px] sm:h-[13px]" /> Flat
                      </span>
                    ) : (
                      <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap">
                        <Hotel size={11} className="sm:w-[13px] sm:h-[13px]" /> Hotel
                      </span>
                    )}

                    {p.gender_policy && p.gender_policy !== "MIXED" && (
                      <span className="px-1.5 sm:px-2 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[9px] sm:text-[10px] font-bold">
                        {p.gender_policy}
                      </span>
                    )}
                  </div>

                  <Badge
                    variant={
                      isApproved
                        ? "available"
                        : p.verification_status === "CHANGES_REQUESTED"
                        ? "maintenance"
                        : "pending"
                    }
                    label={
                      isApproved
                        ? "Live"
                        : p.verification_status === "CHANGES_REQUESTED"
                        ? "Revisions"
                        : "In Review"
                    }
                  />
                </div>

                {/* Property Name & Location */}
                <div className="mb-3 sm:mb-4">
                  <h3 className="text-sm sm:text-lg font-bold text-fs-ink leading-snug line-clamp-2 sm:line-clamp-1">{p.name}</h3>
                  <p className="text-[11px] sm:text-xs text-fs-muted flex items-center gap-1 mt-1 min-w-0">
                    <MapPin size={12} className="text-fs-muted flex-shrink-0" />
                    <span className="truncate">{p.address || `${p.city}, ${p.state}`}</span>
                  </p>
                </div>

                {/* Inventory & Pricing Metrics */}
                <div className="grid grid-cols-3 gap-1 sm:gap-2 p-2 sm:p-3 rounded-xl bg-fs-surface border border-fs-border-subtle text-center mb-3 sm:mb-4">
                  <div className="min-w-0">
                    <span className="text-[9px] sm:text-[10px] text-fs-muted font-semibold block uppercase truncate">Units</span>
                    <span className="text-[11px] sm:text-xs font-bold text-fs-ink truncate block">
                      {p.total_units} {p.unit_type === "BED" ? "Beds" : p.unit_type === "ENTIRE_FLAT" ? "Flat" : "Rooms"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] sm:text-[10px] text-fs-muted font-semibold block uppercase truncate">Baths</span>
                    <span className="text-[11px] sm:text-xs font-bold text-fs-ink truncate block">
                      {p.bathrooms_count}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] sm:text-[10px] text-neutral-400 font-semibold block uppercase truncate">Rate</span>
                    <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate block tabular-nums">
                      {formatINR(p.base_hourly_rate)}/hr
                    </span>
                  </div>
                </div>

                {/* Admin Revisions Note if any */}
                {p.verification_status === "CHANGES_REQUESTED" && p.admin_notes && (
                  <div className="p-2 sm:p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[10px] sm:text-xs text-amber-900 mb-3 sm:mb-4 flex items-start gap-1.5">
                    <AlertTriangle size={13} className="text-amber-700 mt-0.5 flex-shrink-0" />
                    <span className="min-w-0 break-words"><strong>Admin Note:</strong> {p.admin_notes}</span>
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-2.5 sm:pt-3 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link
                    href={`/hotels/${p.id}`}
                    target="_blank"
                    className="text-[11px] sm:text-xs font-medium text-neutral-500 hover:text-black flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>Preview</span>
                    <ExternalLink size={11} />
                  </Link>
                  <span className="text-neutral-300">·</span>
                  <Link
                    href="/hotel/rooms"
                    className="text-[11px] sm:text-xs font-medium text-neutral-500 hover:text-black transition-colors whitespace-nowrap"
                  >
                    Inventory
                  </Link>
                </div>

                <Button
                  size="sm"
                  loading={switching === p.id}
                  onClick={() => handleSwitchProperty(p.id)}
                  className={`w-full sm:w-auto justify-center text-[11px] sm:text-xs font-bold cursor-pointer transition-all px-2.5 sm:px-3 whitespace-nowrap ${
                    isSelected
                      ? "bg-fs-surface hover:bg-fs-border-subtle text-fs-ink border border-fs-border"
                      : "bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-xs"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <CheckCircle2 size={12} className="text-emerald-600 flex-shrink-0" />
                      <span>Active</span>
                    </>
                  ) : (
                    <>
                      <span>Manage</span>
                      <ArrowRight size={12} className="flex-shrink-0" />
                    </>
                  )}
                </Button>
              </div>
            </GlassCard>
          );
        })}
      </motion.div>
    </motion.div>
  );
}
