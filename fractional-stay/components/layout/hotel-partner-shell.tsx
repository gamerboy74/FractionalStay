"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { HotelSidebar } from "./hotel-sidebar";
import { HotelTopNav } from "./hotel-top-nav";
import { HotelBottomNav } from "./hotel-bottom-nav";

interface Props {
  org: any;
  children: React.ReactNode;
}

/**
 * Clean Shell for Hotel Partner routes.
 * When a host is in the Onboarding Wizard (/hotel/onboarding) or New Space Wizard (/hotel/properties/new),
 * the shell is 100% full-screen and distraction-free (Airbnb / Booking.com standard).
 * Otherwise, renders the persistent Global Partner Top Header with instant Property Switcher Pill
 * and collapsible responsive sidebar.
 */
export function HotelPartnerShell({ org, children }: Props) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isWizard = pathname === "/hotel/onboarding" || pathname.startsWith("/hotel/properties/new");

  if (isWizard) {
    return (
      <div className="min-h-dvh bg-fs-surface text-fs-ink w-full">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-fs-surface text-fs-ink">
      <HotelSidebar org={org} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 ml-0 lg:ml-64 bg-fs-surface">
        <HotelTopNav org={org} onMenuToggle={() => setSidebarOpen((prev) => !prev)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 relative z-10">
          {children}
        </main>
        <HotelBottomNav />
      </div>
    </div>
  );
}
