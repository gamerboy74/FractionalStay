"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  CalendarDays,
  BedDouble,
  BarChart3,
  Users,
  Settings,
  Clock,
  Menu,
  X,
  LogOut,
  QrCode,
  Star,
  Building2,
  Compass,
  ShieldCheck,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const NAV_GROUPS = [
  {
    title: "OPERATIONS",
    items: [
      { href: "/hotel/properties", icon: Building2, label: "My Properties & Spaces" },
      { href: "/hotel/dashboard", icon: LayoutDashboard, label: "Dashboard" },
      { href: "/hotel/concierge", icon: MessageSquare, label: "Guest Concierge & Chat", badge: "Live" },
      { href: "/hotel/scanner", icon: QrCode, label: "QR Turnstile Scanner" },
      { href: "/hotel/bookings", icon: CalendarDays, label: "Live Bookings" },
      { href: "/hotel/rooms", icon: BedDouble, label: "Rooms & Beds" },
    ],
  },
  {
    title: "REPUTATION & VISIBILITY",
    items: [
      { href: "/hotel/visibility", icon: TrendingUp, label: "Search Visibility & Rank" },
      { href: "/hotel/reviews", icon: Star, label: "Guest Reviews" },
      { href: "/hotel/profile", icon: ShieldCheck, label: "Host Profile & Bio" },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { href: "/hotel/revenue", icon: BarChart3, label: "Payouts & Revenue" },
      { href: "/hotel/staff", icon: Users, label: "Staff Roster" },
      { href: "/hotel/settings", icon: Settings, label: "Policies & Bank" },
    ],
  },
];

interface HotelSidebarProps {
  org: any;
  open?: boolean;
  onClose?: () => void;
}

export function HotelSidebar({ org, open: controlledOpen, onClose }: HotelSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isDrawerOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const handleClose = onClose || (() => setInternalOpen(false));

  async function handleLogout() {
    await createClient().auth.signOut();
    router.push("/");
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white text-fs-ink">
      {/* Clean Brand Header */}
      <div className="p-5 pr-12 pb-4 border-b border-fs-border lg:pr-5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_2px_10px_rgba(232,54,99,0.28)]">
            <Clock size={16} className="text-white" />
          </div>
          <span className="font-extrabold text-sm text-fs-ink tracking-tight">
            <span className="text-fs-primary">Fractional</span><span className="text-fs-ink font-semibold">Stay</span>
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-fs-surface border border-fs-border text-fs-ink-secondary ml-auto font-bold">
            Partner
          </span>
        </Link>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <span className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-fs-subtle">
              {group.title}
            </span>
            {group.items.map(({ href, icon: Icon, label, badge }: any) => {
              const active = pathname === href || (href !== "/hotel/dashboard" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={handleClose}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all",
                    active
                      ? "bg-fs-primary text-white font-bold shadow-sm"
                      : "text-fs-muted hover:bg-fs-surface hover:text-fs-ink"
                  )}
                >
                  <Icon size={15} className={active ? "text-white" : "text-fs-muted"} />
                  <span>{label}</span>
                  {badge && (
                    <span
                      className={cn(
                        "ml-auto text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full border",
                        active
                          ? "bg-white/20 text-white border-white/30"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer / Switch Mode & Logout */}
      <div className="p-3 border-t border-fs-border bg-fs-surface space-y-1">
        <Link
          href="/search"
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fs-ink-secondary hover:bg-white hover:text-fs-ink transition-colors"
        >
          <Compass size={14} className="text-fs-muted" />
          <span>Switch to Traveler View</span>
        </Link>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fs-muted hover:bg-fs-primary-soft hover:text-fs-danger transition-colors cursor-pointer"
        >
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Drawer */}
      {isDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={handleClose} />
          <div className="relative w-72 max-w-[85vw] bg-white border-r border-fs-border h-full shadow-2xl z-10 flex flex-col">
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 z-20 p-1.5 rounded-lg text-fs-muted hover:text-fs-ink hover:bg-fs-surface cursor-pointer"
            >
              <X size={18} />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 left-0 z-30 bg-white border-r border-fs-border">
        <SidebarContent />
      </aside>
    </>
  );
}
