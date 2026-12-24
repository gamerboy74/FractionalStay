"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  BedDouble,
  Home,
  ChevronDown,
  Check,
  PlusCircle,
  ExternalLink,
  Search,
  Menu,
  Sparkles,
  ShieldCheck,
  Clock,
  Layers,
  Pause,
  Play,
  AlertTriangle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface HotelTopNavProps {
  org: any;
  onMenuToggle?: () => void;
}

export function HotelTopNav({ org, onMenuToggle }: HotelTopNavProps) {
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "DORMITORY" | "FLAT_APARTMENT" | "HOTEL">("ALL");
  const [switching, setSwitching] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const stickyHeaderRef = useRef<HTMLDivElement>(null);
  const [popoverTop, setPopoverTop] = useState(68);

  const hotels: any[] = org?.hotels || [];
  const activeHotelId = org?.activeHotelId || hotels[0]?.id;
  const activeHotel = hotels.find((h: any) => h.id === activeHotelId) || hotels[0];

  // Pause / Snooze for today state
  const [isPaused, setIsPaused] = useState(Boolean(activeHotel?.is_paused_today));
  const [pauseReason, setPauseReason] = useState(activeHotel?.pause_reason || "PERSONAL_USE");
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState("PERSONAL_USE");
  const [isSubmittingPause, setIsSubmittingPause] = useState(false);

  useEffect(() => {
    setIsPaused(Boolean(activeHotel?.is_paused_today));
    setPauseReason(activeHotel?.pause_reason || "PERSONAL_USE");
  }, [activeHotel]);

  async function handleTogglePause(shouldPause: boolean, reason = "PERSONAL_USE") {
    if (!activeHotel?.id) return;
    setIsSubmittingPause(true);
    try {
      const res = await fetch("/api/hotel/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: activeHotel.id,
          is_paused: shouldPause,
          reason,
        }),
      });
      if (res.ok) {
        setIsPaused(shouldPause);
        setPauseReason(reason);
        setShowPauseModal(false);
        toast.success(
          shouldPause
            ? "Property paused for today. New travelers cannot book online."
            : "Property bookings resumed! Listing is active."
        );
      } else {
        toast.error("Failed to update pause status");
      }
    } catch (err) {
      console.error("Failed to toggle pause:", err);
      toast.error("Network error while updating pause status");
    } finally {
      setIsSubmittingPause(false);
    }
  }

  // Close on Escape key and click outside
  useEffect(() => {
    if (!switcherOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSwitcherOpen(false);
    }
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [switcherOpen]);

  function toggleSwitcher() {
    if (!switcherOpen && stickyHeaderRef.current) {
      const rect = stickyHeaderRef.current.getBoundingClientRect();
      setPopoverTop(Math.max(64, Math.round(rect.bottom + 4)));
    }
    setSwitcherOpen((prev) => !prev);
  }

  async function handleSwitch(targetId: string) {
    if (targetId === activeHotel?.id) {
      setSwitcherOpen(false);
      return;
    }
    setSwitching(true);
    try {
      const res = await fetch("/api/hotel/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotelId: targetId }),
      });
      if (res.ok) {
        setSwitcherOpen(false);
        router.refresh();
      }
    } catch (err) {
      console.error("[HotelTopNav] Failed to switch property:", err);
    } finally {
      setSwitching(false);
    }
  }

  const filteredHotels = hotels.filter((h: any) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      h.name?.toLowerCase().includes(query) ||
      h.city?.toLowerCase().includes(query) ||
      h.address?.toLowerCase().includes(query);

    const cat = (h.property_type || h.category || "").toUpperCase();
    const matchesCategory =
      categoryFilter === "ALL" ||
      (categoryFilter === "DORMITORY" && (cat === "DORMITORY" || cat === "BED")) ||
      (categoryFilter === "FLAT_APARTMENT" && (cat === "FLAT_APARTMENT" || cat === "SERVICED_APARTMENT" || cat === "ENTIRE_FLAT")) ||
      (categoryFilter === "HOTEL" && (cat === "HOTEL" || cat === "BOUTIQUE" || cat === "ROOM"));

    return matchesSearch && matchesCategory;
  });

  const getPropertyIcon = (type?: string) => {
    const t = (type || "").toUpperCase();
    if (t.includes("DORM") || t === "BED") return <BedDouble size={15} className="text-indigo-600" />;
    if (t.includes("FLAT") || t.includes("APARTMENT")) return <Home size={15} className="text-sky-600" />;
    return <Building2 size={15} className="text-amber-600" />;
  };

  const getStatusBadge = (h: any) => {
    const isLive = h.verification_status === "APPROVED" || h.is_active;
    const isNeedsFix = h.verification_status === "CHANGES_REQUESTED";

    if (isLive) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Live
        </span>
      );
    }
    if (isNeedsFix) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
          ● Changes Req.
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
        ● In Review
      </span>
    );
  };

  return (
    <>
      <div ref={stickyHeaderRef} className="sticky top-0 z-30">
        {/* Sticky Amber Alert Banner when Paused */}
        {isPaused && (
          <div className="w-full bg-amber-500/15 border-b border-amber-500/30 px-3 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 backdrop-blur-md">
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0 mt-1 sm:mt-0" />
              <span className="font-bold line-clamp-2 sm:truncate">
                ⏸️ {activeHotel?.name || "This space"} is PAUSED for today (
                {pauseReason === "PERSONAL_USE"
                  ? "Personal / Family Use"
                  : pauseReason === "MAINTENANCE"
                  ? "Maintenance & Cleaning"
                  : pauseReason === "WALKIN_CASH_GUEST"
                  ? "Offline Walk-in Occupied"
                  : "Staff Shortage"}
                )
              </span>
              <span className="hidden md:inline text-amber-800/80">
                · New guests cannot book online today. Confirmed bookings remain valid.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleTogglePause(false)}
              disabled={isSubmittingPause}
              className="w-full sm:w-auto sm:ml-3 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors cursor-pointer flex-shrink-0 text-center"
            >
              {isSubmittingPause ? "Resuming..." : "Resume Bookings"}
            </button>
          </div>
        )}

        <header className="h-16 w-full bg-white/90 backdrop-blur-md border-b border-fs-border px-3 sm:px-6 flex items-center justify-between gap-2 transition-all">
        {/* Left: Mobile Drawer Trigger + Property Switcher Pill */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {onMenuToggle && (
            <button
              type="button"
              onClick={onMenuToggle}
              className="lg:hidden p-2 -ml-1.5 rounded-xl text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer flex-shrink-0"
              aria-label="Toggle navigation menu"
            >
              <Menu size={20} />
            </button>
          )}

          {/* Global Property Switcher Pill */}
          <div className="relative min-w-0" ref={popoverRef}>
            <button
              type="button"
              onClick={toggleSwitcher}
              aria-expanded={switcherOpen}
              className={cn(
                "flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-xl border transition-all text-left group cursor-pointer max-w-full",
                switcherOpen
                  ? "bg-neutral-100 border-neutral-400 shadow-sm"
                  : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100 hover:border-neutral-300"
              )}
              title="Switch Active Property or Dormitory"
            >
              <div className="w-7 h-7 rounded-lg bg-white shadow-xs flex items-center justify-center flex-shrink-0 border border-neutral-200/60">
                {getPropertyIcon(activeHotel?.property_type || activeHotel?.category)}
              </div>

              <div className="min-w-0 pr-0.5 sm:pr-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-neutral-900 truncate max-w-[115px] sm:max-w-[220px] md:max-w-[300px]">
                    {activeHotel?.name || "Select Space"}
                  </span>
                  <span className="hidden sm:inline-block">
                    {getStatusBadge(activeHotel || {})}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 truncate hidden sm:block">
                  {activeHotel?.city || "Ranchi"} · {activeHotel?.property_type === "DORMITORY" ? "Dormitory / Beds" : activeHotel?.property_type === "FLAT_APARTMENT" ? "Furnished Flat" : "Hotel Suites"}
                </p>
              </div>

              <ChevronDown
                size={14}
                className={cn(
                  "text-neutral-400 transition-transform duration-200 flex-shrink-0",
                  switcherOpen && "rotate-180 text-neutral-700"
                )}
              />
            </button>

            {/* Switcher Popover */}
            {switcherOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
                  onClick={() => setSwitcherOpen(false)}
                />
                <div
                  style={{ top: popoverTop }}
                  className="fixed sm:absolute sm:!top-full left-3 right-3 sm:left-0 sm:right-auto sm:mt-2 sm:w-96 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl bg-white border border-fs-border shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  {/* Popover Header */}
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-neutral-100">
                    <div className="flex items-center gap-2">
                      <Layers size={15} className="text-neutral-500" />
                      <span className="text-xs font-bold uppercase tracking-wider text-neutral-700">
                        Switch Space
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-full font-medium">
                      {hotels.length} {hotels.length === 1 ? "Property" : "Properties"}
                    </span>
                  </div>

                  {/* Search Bar */}
                  <div className="relative mb-2">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by space name or locality..."
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-black"
                      autoFocus
                    />
                  </div>

                  {/* Category Filters */}
                  <div className="flex items-center gap-1 mb-2 overflow-x-auto pb-1">
                    {(["ALL", "DORMITORY", "FLAT_APARTMENT", "HOTEL"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={cn(
                          "text-[10px] font-medium px-2 py-0.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer",
                          categoryFilter === cat
                            ? "bg-neutral-900 text-white font-semibold"
                            : "text-neutral-500 hover:bg-neutral-100"
                        )}
                      >
                        {cat === "ALL" ? "All" : cat === "DORMITORY" ? "Dorms / Beds" : cat === "FLAT_APARTMENT" ? "Flats" : "Hotels"}
                      </button>
                    ))}
                  </div>

                  {/* Properties List */}
                  <div className="max-h-60 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    {filteredHotels.length === 0 ? (
                      <div className="py-6 text-center text-xs text-neutral-400">
                        No matching properties found.
                      </div>
                    ) : (
                      filteredHotels.map((h: any) => {
                        const isSelected = h.id === activeHotel?.id;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => handleSwitch(h.id)}
                            disabled={switching}
                            className={cn(
                              "w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition-all group cursor-pointer border",
                              isSelected
                                ? "bg-neutral-900 text-white border-transparent shadow-sm"
                                : "bg-white border-neutral-100 hover:bg-neutral-50 hover:border-neutral-200 text-neutral-900"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                                  isSelected
                                    ? "bg-white/20"
                                    : "bg-neutral-100"
                                )}
                              >
                                {getPropertyIcon(h.property_type || h.category)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold truncate text-xs leading-snug">
                                  {h.name}
                                </p>
                                <p
                                  className={cn(
                                    "text-[10px] truncate leading-tight mt-0.5",
                                    isSelected ? "text-neutral-300" : "text-neutral-500"
                                  )}
                                >
                                  {h.city || "Ranchi"} · {h.property_type === "DORMITORY" ? "Bunk Beds" : h.property_type === "FLAT_APARTMENT" ? "Furnished Flat" : "Hotel Suite"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                              {getStatusBadge(h)}
                              {isSelected && (
                                <Check
                                  size={15}
                                  className={cn(
                                    "ml-1",
                                    isSelected ? "text-white" : "text-black"
                                  )}
                                />
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Popover Actions Footer */}
                  <div className="border-t border-neutral-100 pt-2 mt-2 space-y-1">
                    <Link
                      href="/hotel/properties/new"
                      onClick={() => setSwitcherOpen(false)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <PlusCircle size={15} />
                        <span>Add New Space (Fast Setup)</span>
                      </div>
                      <span className="text-[10px] font-normal opacity-80">3 min</span>
                    </Link>

                    <Link
                      href="/hotel/properties"
                      onClick={() => setSwitcherOpen(false)}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-neutral-600 hover:bg-neutral-100 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 size={14} />
                        <span>Manage All Properties Hub</span>
                      </div>
                      <span className="text-[10px] text-neutral-400">View All →</span>
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Quick Context Actions & Host Profile */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          {/* Pause / Resume for Today Master Toggle */}
          {activeHotel && (
            isPaused ? (
              <button
                type="button"
                onClick={() => handleTogglePause(false)}
                disabled={isSubmittingPause}
                aria-label="Resume online bookings for today"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 transition-all cursor-pointer shadow-xs flex-shrink-0"
                title="Resume online bookings for today"
              >
                <Play size={13} className="fill-amber-800" />
                <span className="sm:hidden">Resume</span>
                <span className="hidden sm:inline">Resume Today</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPauseModal(true)}
                aria-label="Pause online bookings for today"
                className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 border border-neutral-200/80 transition-colors cursor-pointer flex-shrink-0"
                title="Pause new online bookings for today (personal use / maintenance / walk-ins)"
              >
                <Pause size={13} className="text-neutral-500" />
                <span className="hidden sm:inline">Pause for Today</span>
              </button>
            )
          )}

          {/* Hub Link */}
          <Link
            href="/hotel/properties"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors"
            title="View all listed properties"
          >
            <Building2 size={14} className="text-neutral-500" />
            <span>My Spaces</span>
            <span className="font-mono text-[10px] bg-neutral-200 px-1.5 py-0.2 rounded-md font-semibold text-neutral-700">
              {hotels.length}
            </span>
          </Link>

          {/* Public Listing Preview */}
          {activeHotel?.id && (
            <Link
              href={`/hotels/${activeHotel.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition-colors"
              title="View how travelers see this space"
            >
              <span>Live Listing</span>
              <ExternalLink size={13} className="text-neutral-400" />
            </Link>
          )}

          {/* Host Identity Badge */}
          <Link
            href="/hotel/profile"
            className="flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2 sm:pl-2 sm:pr-3 py-1 rounded-full bg-neutral-100 border border-neutral-200/80 hover:border-neutral-300 transition-all cursor-pointer flex-shrink-0"
            title="Host Bio & Super Admin Verification Passport"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-fs-primary to-fs-primary-deep flex items-center justify-center text-white text-[10px] font-bold shadow-xs">
              {org?.name?.[0]?.toUpperCase() || "H"}
            </div>
            <span className="hidden sm:inline text-xs font-medium text-neutral-800 truncate max-w-[120px]">
              {org?.name || "Host Portal"}
            </span>
            <ShieldCheck size={14} className="text-emerald-500 flex-shrink-0" />
          </Link>
        </div>
      </header>
      </div>

      {/* Pause Confirmation Modal */}
      {showPauseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setShowPauseModal(false)}
          />
          <div className="relative bg-white border border-fs-border rounded-2xl shadow-2xl p-4 sm:p-5 max-w-md w-full max-h-[90dvh] overflow-y-auto z-10 space-y-4 animate-in fade-in zoom-in-95 duration-150 text-left">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2 text-amber-600">
                <AlertTriangle size={18} />
                <h3 className="font-bold text-sm text-neutral-900">
                  Pause Online Bookings for Today?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPauseModal(false)}
                aria-label="Close pause modal"
                className="text-neutral-400 hover:text-neutral-600 p-2 -mr-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-neutral-600 leading-relaxed">
              Pausing <strong>{activeHotel?.name}</strong> immediately hides it from traveler search results for the remainder of today. Any <strong>already confirmed guest bookings remain valid</strong>.
            </p>

            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Select Reason for Today
              </label>

              {[
                {
                  id: "PERSONAL_USE",
                  label: "Personal / Family Use",
                  desc: "Relatives or family are occupying the flat or space today.",
                },
                {
                  id: "MAINTENANCE",
                  label: "Repairs & Deep Cleaning",
                  desc: "Geyser, plumbing, painting, or sanitization in progress.",
                },
                {
                  id: "WALKIN_CASH_GUEST",
                  label: "Walk-in Cash Guests",
                  desc: "Held for offline students or attendants to avoid double-booking.",
                },
                {
                  id: "STAFF_SHORTAGE",
                  label: "Caretaker Off / Short Staff",
                  desc: "No staff available to check in guests or change linens today.",
                },
              ].map((reason) => (
                <label
                  key={reason.id}
                  onClick={() => setSelectedReason(reason.id)}
                  className={cn(
                    "flex items-start gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-all",
                    selectedReason === reason.id
                      ? "border-amber-500 bg-amber-500/10 text-neutral-900 font-medium"
                      : "border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                  )}
                >
                  <input
                    type="radio"
                    name="pause_reason"
                    checked={selectedReason === reason.id}
                    onChange={() => setSelectedReason(reason.id)}
                    className="mt-0.5 accent-amber-600 cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold">{reason.label}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      {reason.desc}
                    </p>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowPauseModal(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleTogglePause(true, selectedReason)}
                disabled={isSubmittingPause}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer"
              >
                {isSubmittingPause ? "Pausing..." : "Confirm & Pause for Today"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
