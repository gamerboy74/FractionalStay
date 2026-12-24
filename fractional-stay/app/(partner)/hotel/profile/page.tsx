"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { useHotelProfile, useUpdateHotelProfile } from "@/lib/hooks/use-hotel-partner";
import {
  Building2, ShieldCheck, Star, Clock, Sparkles,
  Phone, Mail, ExternalLink, Award, CheckCircle2,
} from "lucide-react";

const schema = z.object({
  hostName:     z.string().min(2, "Name is required"),
  businessName: z.string().min(2, "Business name is required"),
  bio:          z.string().min(5, "Bio is required"),
  phone:        z.string().min(7, "Phone is required"),
  email:        z.string().email("Invalid email"),
  gstin:        z.string().optional(),
});
type FormData = z.infer<typeof schema>;

function SkeletonLine({ w = "w-32" }: { w?: string }) {
  return <div className={`h-4 ${w} rounded-lg bg-neutral-100 animate-pulse`} />;
}

export default function HotelHostProfilePage() {
  // ── Data ─────────────────────────────────────────────────────────
  const { data, isLoading } = useHotelProfile();
  const updateProfile       = useUpdateHotelProfile();

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      hostName:     "",
      businessName: "",
      bio:          "",
      phone:        "",
      email:        "",
      gstin:        "",
    },
  });

  // Populate form once data arrives
  useEffect(() => {
    if (data) {
      reset({
        hostName:     data.hostName     || "",
        businessName: data.businessName || "",
        bio:          data.bio          || "",
        phone:        data.phone        || "",
        email:        data.email        || "",
        gstin:        data.gstin        || "",
      });
    }
  }, [data, reset]);

  const hostName = watch("hostName");
  const initials = hostName
    .split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "HP";

  async function onSubmit(values: FormData) {
    await updateProfile.mutateAsync(values);
  }

  // ── Stats from API ────────────────────────────────────────────────
  const stats = {
    staysCompleted:    data?.staysCompleted    ?? "—",
    rating:            data?.rating            ?? "—",
    reviewsCount:      data?.reviewsCount      ?? "—",
    responseRate:      data?.responseRate      ?? "—",
    uvBufferAdherence: data?.uvBufferAdherence ?? "—",
    superhostRank:     data?.superhostRank     ?? "—",
    hotelName:         data?.hotelName         ?? "—",
    city:              data?.city              ?? "—",
    isLive:            data?.isLive            ?? false,
  };

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-5xl text-fs-ink">

      {/* Page Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fs-ink flex items-center gap-2">
            <Building2 size={24} className="text-fs-primary" />
            Host &amp; Property Profile
          </h1>
          <p className="text-xs text-fs-muted mt-1">
            Manage your verified host identity, bio, response commitments, and legal business credentials.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start flex-wrap">
          <Link
            href={data?.hostId ? `/hosts/${data.hostId}` : "/hosts/host-01"}
            target="_blank"
            className="bg-white border border-fs-border text-fs-ink hover:border-fs-ink text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>View Public Host Profile</span>
            <ExternalLink size={13} />
          </Link>
          <Link
            href={data?.hotelId ? `/hotels/${data.hotelId}` : "/search"}
            target="_blank"
            className="bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>View Hotel Listing</span>
            <ExternalLink size={13} />
          </Link>
        </div>
      </motion.div>

      {/* Stats Badges */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: "Host Status",
            value: isLoading ? null : `${stats.rating} ★`,
            sub:   isLoading ? null : stats.superhostRank,
            icon: Award,
            iconClass: "text-amber-500",
            subClass: "text-emerald-700 font-semibold",
          },
          {
            label: "Response Rate",
            value: isLoading ? null : stats.responseRate,
            sub:   "Fast host concierge response",
            icon: Clock,
            iconClass: "text-neutral-400",
            subClass: "text-neutral-500",
          },
          {
            label: "30-min UV Buffer",
            value: isLoading ? null : `${stats.uvBufferAdherence} Adherence`,
            sub:   "Zero overlap incidents",
            icon: Sparkles,
            iconClass: "text-emerald-600",
            subClass: "text-emerald-700 font-semibold",
          },
          {
            label: "Verified Stays",
            value: isLoading ? null : `${stats.staysCompleted} Stays`,
            sub:   "Completed seamlessly",
            icon: ShieldCheck,
            iconClass: "text-emerald-600",
            subClass: "text-neutral-500",
          },
        ].map(({ label, value, sub, icon: Icon, iconClass, subClass }) => (
          <GlassCard key={label} padding="none" className="p-3.5 sm:p-5 space-y-1 bg-white border-neutral-200/80 shadow-sm min-w-0">
            <div className="flex items-center justify-between gap-1 text-xs text-neutral-500 font-medium">
              <span className="truncate">{label}</span>
              <Icon size={14} className={`${iconClass} flex-shrink-0`} />
            </div>
            {value === null
              ? <div className="h-6 w-24 bg-neutral-100 rounded animate-pulse mt-1" />
              : <p className="text-lg sm:text-xl font-black text-fs-ink leading-tight">{value}</p>
            }
            {sub === null
              ? <div className="h-3 w-20 bg-neutral-100 rounded animate-pulse" />
              : <p className={`text-[11px] ${subClass}`}>{sub}</p>
            }
          </GlassCard>
        ))}
      </motion.div>

      {/* Verification Badges */}
      <motion.div variants={fadeUp} className="flex flex-wrap gap-2">
        {[
          data?.id_verified && {
            icon: ShieldCheck,
            label: "Government ID Verified",
            color: "text-emerald-700 bg-emerald-50 border-emerald-200",
          },
          data?.gstin && {
            icon: CheckCircle2,
            label: `GSTIN: ${data.gstin}`,
            color: "text-indigo-700 bg-indigo-50 border-indigo-200",
          },
          (data?.rating && data.rating >= 4.8 && (data.staysCompleted ?? 0) > 0) && {
            icon: Star,
            label: `Superhost Certified (${data.rating} ★)`,
            color: "text-amber-700 bg-amber-50 border-amber-200",
          },
          {
            icon: Sparkles,
            label: "30-min UV Buffer Disinfection Protocol",
            color: "text-teal-700 bg-teal-50 border-teal-200",
          },
        ].filter(Boolean).map((badge: any) => {
          const Icon = badge.icon;
          return (
            <span key={badge.label} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${badge.color}`}>
              <Icon size={12} />
              {badge.label}
            </span>
          );
        })}
      </motion.div>

      {/* Profile Form */}
      <motion.div variants={fadeUp}>
        <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 space-y-6 bg-white border-neutral-200/80 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 text-xs">

            {/* Avatar + name preview */}
            <div className="flex items-center gap-4 pb-4 border-b border-fs-border-subtle">
              <div className="w-16 h-16 rounded-full bg-fs-primary-soft text-fs-primary border border-fs-primary/20 flex items-center justify-center font-bold text-xl shadow-xs">
                {isLoading ? <div className="w-6 h-6 bg-fs-border-subtle rounded-full animate-pulse" /> : initials}
              </div>
              <div>
                {isLoading
                  ? <><SkeletonLine w="w-40" /><SkeletonLine w="w-56" /></>
                  : (
                    <>
                      <h3 className="font-bold text-base text-fs-ink">{hostName || "Hotel Partner"}</h3>
                      <p className="text-xs text-fs-muted">
                        Verified Superhost · {data?.businessName} ({stats.hotelName})
                      </p>
                    </>
                  )
                }
              </div>
            </div>

            {/* Name + Business */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label className="font-semibold block mb-1 text-fs-ink-secondary">Host Primary Contact Name *</label>
                <input
                  type="text"
                  {...register("hostName")}
                  className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink transition-all"
                />
                {errors.hostName && <p className="text-red-500 text-[11px] mt-1">{errors.hostName.message}</p>}
              </div>
              <div>
                <label className="font-semibold block mb-1 text-fs-ink-secondary">Business / Entity Name *</label>
                <input
                  type="text"
                  {...register("businessName")}
                  className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink transition-all"
                />
                {errors.businessName && <p className="text-red-500 text-[11px] mt-1">{errors.businessName.message}</p>}
              </div>
            </div>

            {/* Phone + Email + GSTIN */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
              <div>
                <label className="font-semibold block mb-1 text-fs-ink-secondary flex items-center gap-1">
                  <Phone size={12} /> Reception Phone *
                </label>
                <input
                  type="tel"
                  {...register("phone")}
                  className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink transition-all"
                />
                {errors.phone && <p className="text-red-500 text-[11px] mt-1">{errors.phone.message}</p>}
              </div>
              <div>
                <label className="font-semibold block mb-1 text-fs-ink-secondary flex items-center gap-1">
                  <Mail size={12} /> Official Email *
                </label>
                <input
                  type="email"
                  {...register("email")}
                  className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink transition-all"
                />
                {errors.email && <p className="text-red-500 text-[11px] mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label className="font-semibold block mb-1 text-fs-ink-secondary">GSTIN / Tax Registration</label>
                <input
                  type="text"
                  {...register("gstin")}
                  className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink uppercase transition-all"
                />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="font-semibold block mb-1 text-fs-ink-secondary">Host Biography (Displayed on Public Listings) *</label>
              <textarea
                rows={3}
                {...register("bio")}
                className="w-full px-3 py-2 rounded-lg bg-fs-surface border border-fs-border text-fs-ink text-xs resize-none leading-relaxed focus:bg-white focus:outline-none focus:ring-1 focus:ring-fs-ink transition-all"
                placeholder="Share your hospitality philosophy, check-in instructions, and local area highlights..."
              />
              {errors.bio && <p className="text-red-500 text-[11px] mt-1">{errors.bio.message}</p>}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] text-fs-muted">
                All changes sync automatically to public listings and guest confirmations.
              </span>
              <Button
                type="submit"
                loading={updateProfile.isPending}
                className="w-full sm:w-auto justify-center !bg-gradient-to-r !from-fs-primary !to-fs-primary-hover !text-white !rounded-xl !px-6 !font-bold hover:!from-fs-primary-hover hover:!to-fs-primary-deep shadow-sm cursor-pointer"
              >
                Save Host Profile
              </Button>
            </div>
          </form>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
