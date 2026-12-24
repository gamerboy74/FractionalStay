"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Compass, Search, Heart, CalendarCheck, User } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Explore", icon: Compass, match: (p: string) => p === "/" },
  { href: "/search", label: "Search", icon: Search, match: (p: string) => p.startsWith("/search") },
  { href: "/account/saved", label: "Saved", icon: Heart, match: (p: string) => p.startsWith("/account/saved") },
  { href: "/account/bookings", label: "Trips", icon: CalendarCheck, match: (p: string) => p.startsWith("/account/bookings") },
  {
    href: "/account/profile",
    label: "Profile",
    icon: User,
    match: (p: string) =>
      p === "/account" || p.startsWith("/account/profile") || p.startsWith("/account/reviews"),
  },
];

/**
 * Thumb-zone bottom navigation bar for mobile devices (< md).
 * Automatically hides on hotel detail & booking checkout routes
 * where sticky reserve/pay bars own the bottom edge.
 */
export function MobileBottomNav() {
  const pathname = usePathname();

  // Avoid stacking two sticky bottom bars on hotel detail or checkout pages
  const hideOnRoute = pathname.startsWith("/hotels/");
  if (hideOnRoute) return null;

  return (
    <>
      {/* Spacer keeps footer links scrollable above the fixed bottom bar */}
      <div
        aria-hidden="true"
        className="md:hidden h-[calc(4rem+env(safe-area-inset-bottom))] shrink-0"
      />
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-fs-border shadow-[0_-4px_24px_rgba(24,24,27,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-stretch h-16 px-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-xl transition-colors active:scale-95",
                  active ? "text-fs-primary" : "text-fs-muted hover:text-fs-ink"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-bottom-nav-indicator"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute top-0 w-8 h-[2.5px] rounded-full bg-fs-primary"
                  />
                )}
                <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                <span className={cn("text-[10px] leading-none tracking-tight", active ? "font-extrabold" : "font-semibold")}>
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
