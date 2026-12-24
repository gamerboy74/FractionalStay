"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Menu,
  X,
  Clock,
  Search,
  User,
  LogOut,
  Heart,
  ChevronDown,
  Compass,
  Building2,
  ShieldCheck,
  HelpCircle,
  CalendarCheck,
  FileText,
  MapPin,
  Sparkles,
  LayoutGrid,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pagesNavOpen, setPagesNavOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPagesNavOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close on route change
  useEffect(() => {
    setPagesNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const navLinks = [
    { href: "/search", label: "Find Stays" },
    { href: "/search?category=transit", label: "Transit Pods" },
    { href: "/search?category=work", label: "Worksuites" },
    { href: "/hotel/dashboard", label: "Partner Portal" },
  ];

  return (
    <motion.header
      className={cn(
        "sticky top-0 z-40 transition-all duration-300",
        scrolled
          ? "border-b border-fs-border bg-white/95 shadow-[0_2px_16px_rgba(0,0,0,0.06)] backdrop-blur-md"
          : "bg-white/95 backdrop-blur-sm border-b border-fs-border-subtle"
      )}
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
        {/* Logo: Airbnb Rausch Mark */}
        <Link href="/" className="flex items-center gap-2.5 flex-shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_2px_10px_rgba(232,54,99,0.28)] group-hover:scale-105 transition-transform">
            <Clock size={18} className="text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-lg tracking-tight text-fs-ink leading-none">
              <span className="text-fs-primary">Fractional</span><span className="text-fs-ink font-bold">Stay</span>
            </span>
            <span className="text-[10px] tracking-wider uppercase font-extrabold text-fs-muted mt-0.5">
              Hourly Luxury
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links + All Pages Menu */}
        <div className="hidden lg:flex items-center gap-1.5">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all",
                pathname === l.href
                  ? "text-fs-ink bg-fs-surface"
                  : "text-fs-muted hover:text-fs-ink hover:bg-fs-surface"
              )}
            >
              {l.label}
            </Link>
          ))}

          {/* All Pages Dropdown Trigger */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setPagesNavOpen((p) => !p)}
              aria-expanded={pagesNavOpen}
              aria-haspopup="menu"
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-2xs",
                pagesNavOpen
                  ? "bg-fs-ink text-white"
                  : "bg-fs-surface text-fs-ink hover:bg-fs-border-subtle border border-fs-border"
              )}
              title="Explore all pages and site navigation"
            >
              <LayoutGrid size={13} className={pagesNavOpen ? "text-white" : "text-fs-primary"} />
              <span>All Pages Nav</span>
              <ChevronDown
                size={12}
                className={cn("transition-transform duration-200", pagesNavOpen && "rotate-180")}
              />
            </button>

            {/* Dropdown Menu */}
            <AnimatePresence>
              {pagesNavOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-[min(540px,calc(100vw-2rem))] bg-white border border-fs-border rounded-2xl shadow-xl p-5 z-50 text-fs-ink"
                >
                  <div className="grid grid-cols-2 gap-6 text-xs">
                    {/* Column 1: Stays & Discovery */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-neutral-400">
                        <Search size={12} />
                        <span>Hourly Stays &amp; Pods</span>
                      </div>
                      <ul className="space-y-1.5 font-medium">
                        <li>
                          <Link href="/search" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Find Hourly Stays</span>
                            <span className="text-[11px] text-neutral-500">Search by city, check-in hour &amp; duration</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/search?category=transit" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Airport Transit Pods</span>
                            <span className="text-[11px] text-neutral-500">Near BOM, DEL, BLR, HYD, PNQ terminals</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/search?category=work" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Quiet Work Suites</span>
                            <span className="text-[11px] text-neutral-500">Ergonomic chairs &amp; 500Mbps fiber Wi-Fi</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/search?duration_hours=8" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Full Daywork Pass (8 Hours)</span>
                            <span className="text-[11px] text-neutral-500">Uninterrupted focus day passes</span>
                          </Link>
                        </li>
                      </ul>
                    </div>

                    {/* Column 2: Host & Operations */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-neutral-400">
                        <Building2 size={12} />
                        <span>Hosts &amp; Partner Tools</span>
                      </div>
                      <ul className="space-y-1.5 font-medium">
                        <li>
                          <Link href="/hotel/dashboard" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Partner Dashboard</span>
                            <span className="text-[11px] text-neutral-500">Live arrivals, occupancy &amp; revenue</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/hotel/onboarding" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Host Onboarding</span>
                            <span className="text-[11px] text-neutral-500">Register your hotel, dorm, or flat</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/hotel/scanner" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">QR Turnstile Scanner</span>
                            <span className="text-[11px] text-neutral-500">Instant contactless gate clearance</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/hotel/rooms" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">Room Inventory &amp; Status</span>
                            <span className="text-[11px] text-neutral-500">Live turnover &amp; cleaning buffers</span>
                          </Link>
                        </li>
                        <li>
                          <Link href="/hotel/onboarding" className="block p-1.5 rounded-lg hover:bg-neutral-100 transition-colors">
                            <span className="font-bold text-neutral-900 block">List a New Property</span>
                            <span className="text-[11px] text-neutral-500">Monetize daylight room inventory</span>
                          </Link>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Quick Bottom Bar */}
                  <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500">
                    <div className="flex items-center gap-3">
                      <Link href="/support" className="hover:text-black font-semibold">24/7 Concierge</Link>
                      <span>·</span>
                      <Link href="/cancellation" className="hover:text-black font-semibold">Cancellation</Link>
                      <span>·</span>
                      <Link href="/standards" className="hover:text-black font-semibold">QR Standards</Link>
                    </div>
                    <Link href="/account/bookings" className="text-black font-bold hover:underline flex items-center gap-1">
                      <span>My Trips</span>
                      <span>→</span>
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* CTA Section */}
        <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
          {user?.app_metadata?.fs_role === "SUPER_ADMIN" ? (
            <Link
              href="/admin/hotels"
              className="text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 px-3.5 py-1.5 rounded-full hover:bg-amber-200 transition-colors"
            >
              Platform Admin
            </Link>
          ) : user?.app_metadata?.fs_role === "HOTEL_OWNER" || user?.app_metadata?.fs_role === "HOTEL_STAFF" ? (
            <Link
              href="/hotel/dashboard"
              className="text-xs font-bold text-white bg-fs-ink hover:bg-[#000000] px-3.5 py-1.5 rounded-full shadow-sm transition-all"
            >
              Partner Portal →
            </Link>
          ) : (
            <Link
              href="/hotel/onboarding"
              className="text-xs font-bold text-fs-ink hover:text-fs-ink px-3.5 py-2 rounded-full hover:bg-fs-surface transition-colors"
            >
              List your property
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link href="/account/saved" className="btn-ghost text-xs font-bold text-fs-ink" title="Saved Wishlist">
                <Heart size={14} className="text-fs-primary" /> Saved
              </Link>
              <Link href="/account/bookings" className="btn-ghost text-xs font-bold text-fs-ink">
                My Trips
              </Link>
              <Link href="/account/profile" className="btn-ghost text-xs font-bold text-fs-ink">
                <User size={14} /> Profile
              </Link>
              <button type="button" onClick={handleLogout} aria-label="Sign out" className="btn-ghost text-xs font-bold text-fs-ink cursor-pointer">
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="text-xs font-bold text-fs-ink hover:bg-fs-surface px-3 py-2 rounded-full transition-all"
              >
                Sign in
              </Link>
              <Link href="/register">
                <Button size="sm" className="!bg-gradient-to-r !from-fs-primary !to-fs-primary-hover hover:!from-fs-primary-hover hover:!to-fs-primary-deep !text-white !rounded-full !px-4 !py-2 !text-xs font-black shadow-sm">
                  Get Started
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Tablet & Mobile actions + menu toggle */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/search"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold bg-fs-surface border border-fs-border text-fs-ink hover:border-fs-ink transition-colors"
          >
            <Search size={13} className="text-fs-primary" />
            <span>Find Stays</span>
          </Link>
          <button
            type="button"
            className="p-2.5 rounded-xl text-black hover:bg-neutral-100 transition-colors cursor-pointer"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile & Tablet drawer with all pages */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="lg:hidden border-t border-black/10 bg-white px-4 sm:px-6 pb-6 pt-4 space-y-4 shadow-2xl max-h-[calc(100dvh-4.5rem)] overflow-y-auto"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div>
              <p className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-1">Explore Stays</p>
              <div className="space-y-1">
                {navLinks.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="block py-2 text-slate-800 font-semibold hover:text-black text-sm"
                    onClick={() => setMenuOpen(false)}
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-100">
              <p className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-1">Host &amp; Hoteliers</p>
              <div className="space-y-1 text-sm font-medium text-neutral-700">
                <Link href="/hotel/dashboard" className="block py-1.5 hover:text-black font-semibold" onClick={() => setMenuOpen(false)}>Partner Dashboard</Link>
                <Link href="/hotel/scanner" className="block py-1.5 hover:text-black" onClick={() => setMenuOpen(false)}>Turnstile QR Scanner</Link>
                <Link href="/hotel/rooms" className="block py-1.5 hover:text-black" onClick={() => setMenuOpen(false)}>Room Inventory &amp; Status</Link>
                <Link href="/hotel/onboarding" className="block py-1.5 hover:text-black" onClick={() => setMenuOpen(false)}>List Your Property</Link>
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-100">
              <p className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-1">Help &amp; Legal</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-neutral-600 font-medium">
                <Link href="/support" onClick={() => setMenuOpen(false)}>Support</Link>
                <Link href="/cancellation" onClick={() => setMenuOpen(false)}>Cancellation</Link>
                <Link href="/safety" onClick={() => setMenuOpen(false)}>Safety</Link>
                <Link href="/privacy" onClick={() => setMenuOpen(false)}>Privacy</Link>
                <Link href="/terms" onClick={() => setMenuOpen(false)}>Terms</Link>
              </div>
            </div>

            <hr className="divider my-3" />
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span>Signed in as {user.email}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                  <Link href="/account/bookings" className="py-2 px-2 rounded-xl bg-fs-surface border border-fs-border text-fs-ink" onClick={() => setMenuOpen(false)}>My Trips</Link>
                  <Link href="/account/saved" className="py-2 px-2 rounded-xl bg-fs-surface border border-fs-border text-fs-ink" onClick={() => setMenuOpen(false)}>Saved</Link>
                  <Link href="/account/profile" className="py-2 px-2 rounded-xl bg-fs-surface border border-fs-border text-fs-ink" onClick={() => setMenuOpen(false)}>Profile</Link>
                </div>
                <button type="button" onClick={handleLogout} className="btn-secondary w-full cursor-pointer">Sign out</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link href="/login" className="btn-secondary text-center" onClick={() => setMenuOpen(false)}>Sign in</Link>
                <Link href="/register" className="btn-primary text-center" onClick={() => setMenuOpen(false)}>Register</Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
