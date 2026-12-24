"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Zap,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Clock,
  QrCode,
  Award,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { staggerChildren, fadeUp } from "@/lib/motion";

export function HotelVisibilityClient() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadVisibility() {
      try {
        const res = await fetch("/api/hotel/visibility");
        if (res.ok) {
          const json = await res.json();
          setData(json.data);
        }
      } catch (err) {
        console.warn("[HotelVisibility] Load error:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadVisibility();
  }, []);

  const multiplier = data?.multiplier ?? 1.5;
  const isPinned = data?.isPinned ?? true;
  const badgeLabel = data?.badgeLabel ?? "Flagship Transit Hub";
  const estimatedRank = data?.estimatedCityRank ?? "#1 Hero Spotlight";

  return (
    <motion.div
      variants={staggerChildren}
      initial="hidden"
      animate="visible"
      className="space-y-6 max-w-6xl text-fs-ink"
    >
      {/* ─── 1. TOP HEADER ─── */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-fs-primary text-white flex items-center justify-center">
              <TrendingUp size={16} />
            </div>
            <h1 className="text-2xl font-black text-fs-ink">Search Visibility & Algorithmic Rank</h1>
          </div>
          <p className="text-xs text-fs-muted font-medium">
            Monitor how your property is ranked across FractionalStay guest search, city hero spotlights, and layover filters.
          </p>
        </div>

        <Link
          href="/search"
          target="_blank"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-fs-border text-xs font-bold text-fs-ink hover:border-fs-ink transition-colors shadow-2xs"
        >
          <span>View Live Guest Search</span>
          <ExternalLink size={12} className="text-fs-muted" />
        </Link>
      </motion.div>

      {/* ─── 2. HERO VISIBILITY STATUS BANNER ─── */}
      <motion.div variants={fadeUp} className="grid grid-cols-3 gap-2 sm:gap-4">
        {/* Tier Card */}
        <div className="bg-white border border-fs-border rounded-2xl p-3 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold text-fs-muted block uppercase tracking-wider mb-1.5 sm:mb-2 truncate">
              Multiplier
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5">
              <span className="text-xl sm:text-3xl font-black text-fs-ink tabular-nums">{multiplier}x</span>
              <span className="self-start px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-xs font-black bg-fs-primary-soft text-fs-primary border border-fs-primary/25 inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                <Zap size={10} className="fill-fs-primary text-fs-primary sm:w-3 sm:h-3" />
                {multiplier >= 1.5 ? "Flagship" : multiplier >= 1.25 ? "Boosted" : "Standard"}
              </span>
            </div>
            <p className="hidden sm:block text-xs text-fs-muted mt-2">
              Assigned by FractionalStay Super Admin. Grants a {((multiplier - 1) * 100).toFixed(0)}% boost to all organic search placements.
            </p>
          </div>
        </div>

        {/* City Rank Card */}
        <div className="bg-white border border-fs-border rounded-2xl p-3 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold text-fs-muted block uppercase tracking-wider mb-1.5 sm:mb-2 truncate">
              City Rank
            </span>
            <div className="flex items-center gap-2.5">
              <span className="text-sm sm:text-2xl font-black text-fs-ink leading-tight line-clamp-2">{estimatedRank}</span>
            </div>
            <p className="hidden sm:block text-xs text-fs-muted mt-2">
              {isPinned
                ? "Pinned to top hero card for all transit & airport queries in your metropolitan hub."
                : "Eligible for organic rotation based on hourly booking velocity."}
            </p>
          </div>
          {isPinned && (
            <div className="hidden sm:flex mt-3 pt-3 border-t border-fs-border-subtle items-center gap-1.5 text-xs font-bold text-fs-success">
              <Sparkles size={14} className="text-fs-primary" />
              <span>+1,000 Pinned Priority Points Active</span>
            </div>
          )}
        </div>

        {/* Guest Card Badge Card */}
        <div className="bg-white border border-fs-border rounded-2xl p-3 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
          <div>
            <span className="text-[10px] sm:text-[11px] font-bold text-fs-muted block uppercase tracking-wider mb-1.5 sm:mb-2 truncate">
              Live Badge
            </span>
            <div className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-fs-primary text-white text-[9px] sm:text-xs font-black shadow-sm mt-0.5 sm:mt-1 max-w-full">
              <Zap size={10} className="text-white fill-white flex-shrink-0 sm:w-3 sm:h-3" />
              <span className="truncate">{badgeLabel}</span>
            </div>
            <p className="hidden sm:block text-xs text-fs-muted mt-3">
              Displayed prominently on your property’s photo carousel in traveler search results.
            </p>
          </div>
        </div>
      </motion.div>

      {/* ─── 3. ALGORITHMIC FACTORS BREAKDOWN ─── */}
      <motion.div variants={fadeUp} className="bg-white border border-fs-border rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-fs-border-subtle pb-4">
          <div className="min-w-0">
            <h3 className="font-extrabold text-base text-fs-ink">Search Algorithm Factor Breakdown</h3>
            <p className="text-xs text-fs-muted">
              How the FractionalStay neural search engine computes your placement in real-time.
            </p>
          </div>
          <span className="self-start sm:self-auto whitespace-nowrap flex-shrink-0 text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-50 text-fs-success border border-emerald-200">
            Health: 98 / 100
          </span>
        </div>

        <div className="divide-y divide-fs-border-subtle text-xs">
          {(data?.factors ?? [
            { name: "SuperAdmin Strategic Multiplier", weight: "1.5x", status: "Boosted" },
            { name: "City Spotlight Pin", weight: "+1000 pts", status: "Active" },
            { name: "Turnstile QR Scan Reliability", weight: "99.4%", status: "Optimal" },
            { name: "Concierge Chat Response Velocity", weight: "2.1 mins", status: "Optimal" },
            { name: "UV Cleanliness Endorsement", weight: "4.9 / 5.0", status: "Optimal" },
          ]).map((factor: any) => (
            <div key={factor.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 size={15} className="text-fs-success flex-shrink-0" />
                <span className="font-bold text-fs-ink">{factor.name}</span>
              </div>
              <div className="flex items-center gap-3 pl-6 sm:pl-0 flex-shrink-0">
                <span className="font-mono font-extrabold text-fs-ink whitespace-nowrap">{factor.weight}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-fs-surface text-fs-ink-secondary whitespace-nowrap">
                  {factor.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ─── 4. BEST PRACTICE CHECKLIST ─── */}
      <motion.div variants={fadeUp} className="bg-fs-surface border border-fs-border rounded-2xl p-4 sm:p-6 space-y-4">
        <h3 className="font-extrabold text-sm text-fs-ink">Checklist to Maintain Maximum Visibility Tier</h3>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 text-[11px] sm:text-xs">
          {[
            "Turnstile FastPass active across all entry turnstiles",
            "Concierge auto-responder enabled for instant WiFi & Pin delivery",
            "Maintain average reply time under 3 minutes in Host Chat Desk",
            "Zero off-platform payment circumvention flags in guest messages",
            "Verified high-resolution room and workstation photography",
            "Ensure hospital-grade UV sanitization between hourly slots",
          ].map((item, idx) => (
            <div key={idx} className="flex items-center gap-2 bg-white p-3 rounded-xl border border-neutral-200/80">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span className="font-medium text-neutral-800">{item}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
