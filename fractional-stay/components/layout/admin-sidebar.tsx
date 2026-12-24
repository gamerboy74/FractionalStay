"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  Users,
  CalendarDays,
  DollarSign,
  Settings,
  Clock,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  MessageSquareQuote,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const NAV = [
  { href: "/admin",             icon: LayoutDashboard,    label: "Overview"    },
  { href: "/admin/hotels",      icon: Building2,          label: "Hotels"      },
  { href: "/admin/users",       icon: Users,              label: "Users"       },
  { href: "/admin/bookings",    icon: CalendarDays,       label: "Bookings"    },
  { href: "/admin/reviews",     icon: MessageSquareQuote, label: "Reviews"     },
  { href: "/admin/financials",  icon: DollarSign,         label: "Financials"  },
  { href: "/admin/settings",    icon: Settings,           label: "Settings & CMS" },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router   = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await createClient().auth.signOut();
    router.push("/");
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white text-fs-ink">
      {/* Brand Header */}
      <div className="p-5 pb-4 border-b border-fs-border">
        <Link href="/" className="flex items-center gap-2.5 mb-1.5">
          <div className="w-8 h-8 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_2px_10px_rgba(232,54,99,0.28)]">
            <Clock size={16} className="text-white" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-fs-ink">
            <span className="text-fs-primary">Fractional</span><span className="text-fs-ink font-semibold">Stay</span>
          </span>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-fs-surface border border-fs-border text-[11px] font-bold text-fs-ink-secondary">
          <ShieldCheck size={12} className="text-fs-primary" />
          <span>Super Admin Operations</span>
        </div>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV.map(({ href, icon: Icon, label }) => {
          const exact  = href === "/admin";
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all",
                active
                  ? "bg-fs-primary text-white shadow-sm"
                  : "text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              )}
            >
              <Icon size={16} className={active ? "text-white" : "text-fs-muted"} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-fs-border bg-fs-surface">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fs-muted hover:text-fs-danger hover:bg-fs-primary-soft transition-colors"
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-fs-border z-30">
        <SidebarContent />
      </aside>

      {/* Mobile & Tablet Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-fs-border px-3 sm:px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            aria-label="Open admin navigation menu"
            className="p-2 rounded-xl border border-fs-border text-fs-ink hover:bg-fs-surface transition-colors cursor-pointer flex-shrink-0"
            onClick={() => setOpen(true)}
          >
            <Menu size={18} />
          </button>
          <Link href="/admin" className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-fs-primary flex items-center justify-center flex-shrink-0">
              <Clock size={14} className="text-white" />
            </div>
            <span className="font-extrabold text-sm tracking-tight text-fs-ink truncate">
              <span className="text-fs-primary">Fractional</span>Stay Admin
            </span>
          </Link>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-fs-surface border border-fs-border text-[10px] font-bold text-fs-ink-secondary flex-shrink-0">
          <ShieldCheck size={11} className="text-fs-primary" /> Super Admin
        </span>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="lg:hidden fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="lg:hidden fixed left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white border-r border-neutral-200 z-50"
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ type: "spring", damping: 25 }}
            >
              <button
                type="button"
                aria-label="Close admin navigation menu"
                className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
