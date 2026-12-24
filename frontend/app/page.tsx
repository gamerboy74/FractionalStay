"use client";

import React from "react";
import dynamic from "next/dynamic";
import { MainLayout } from "@/components/layouts/MainLayout";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeCTA } from "@/components/home/HomeCTA";
import { HomeStats } from "@/components/home/HomeStats";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { HomeFooter } from "@/components/home/HomeFooter";

// Dynamic imports for code splitting - load heavy components only when needed
const FeaturedProperties = dynamic(
  () => import("@/components/home/FeaturedProperties").then((mod) => ({ default: mod.FeaturedProperties })),
  {
    loading: () => (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card animate-pulse">
            <div className="h-56 bg-gray-200" />
            <div className="p-5">
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-2" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
            </div>
          </div>
        ))}
      </div>
    ),
    ssr: false, // Client-only component
  }
);

export default function Home() {

  return (
    <MainLayout>
      <HomeHero />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-4xl mx-auto">
          <HomeCTA />
        </div>
        <HomeStats />
      </div>
      <WhyChooseSection />
      <HowItWorksSection />
      <FeaturedProperties />
      <HomeFooter />
    </MainLayout>
  );
}
