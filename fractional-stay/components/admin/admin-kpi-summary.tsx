"use client";

import { TrendingUp, Building2, Users, Landmark, ArrowUpRight } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { formatINR } from "@/lib/utils";

interface AdminKpiProps {
  grossVolume?: number;
  platformRevenue?: number;
  activeHotels?: number;
  totalUsers?: number;
}

export function AdminKpiSummary({
  grossVolume = 2845000,
  platformRevenue = 284500,
  activeHotels = 48,
  totalUsers = 1240,
}: AdminKpiProps) {
  const cards = [
    {
      title: "Gross Hourly Volume (GMV)",
      value: formatINR(grossVolume),
      change: "+18.4% vs last month",
      icon: TrendingUp,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      title: "Platform Cut (Take Rate 10%)",
      value: formatINR(platformRevenue),
      change: "Net platform earnings",
      icon: Landmark,
      accent: "text-indigo-700 bg-indigo-50",
    },
    {
      title: "Active Hotel Partners",
      value: activeHotels.toString(),
      change: "Across 6 transit hub cities",
      icon: Building2,
      accent: "text-amber-700 bg-amber-50",
    },
    {
      title: "Registered Guests",
      value: totalUsers.toLocaleString("en-IN"),
      change: "Verified mobile & KYC",
      icon: Users,
      accent: "text-blue-700 bg-blue-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <GlassCard key={c.title} padding="md" className="border-neutral-200 bg-white shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{c.title}</span>
              <div className={`p-2 rounded-xl ${c.accent}`}>
                <Icon size={16} />
              </div>
            </div>
            <div className="text-2xl font-black text-fs-ink">{c.value}</div>
            <p className="text-[11px] text-neutral-500 font-medium flex items-center gap-1">
              <ArrowUpRight size={12} className="text-emerald-600" />
              {c.change}
            </p>
          </GlassCard>
        );
      })}
    </div>
  );
}
