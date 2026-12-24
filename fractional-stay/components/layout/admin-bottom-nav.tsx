"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { LayoutDashboard, Building2, CalendarDays, Users, DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/hotels", label: "Hotels", icon: Building2 },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarDays },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/financials", label: "Finance", icon: DollarSign },
];

/**
 * Thumb-zone bottom navigation bar for the Super Admin Panel (< lg).
 * Mirrors the light porcelain/Hibiscus theme of AdminSidebar.
 */
export function AdminBottomNav() {
  const pathname = usePathname();

  return (
    <>
      <div
        aria-hidden="true"
        className="lg:hidden h-[calc(4rem+env(safe-area-inset-bottom))] shrink-0"
      />
      <nav
        aria-label="Admin mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-fs-border shadow-[0_-4px_24px_rgba(24,24,27,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-stretch h-16 px-1">
          {ADMIN_NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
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
                    layoutId="admin-bottom-nav-indicator"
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
