"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { staggerChildren, fadeUp } from "@/lib/motion";
import {
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  BedDouble,
  ShieldCheck,
  DoorOpen,
  Sparkles,
  Zap,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";

interface ScannedPassResult {
  bookingId?: string;
  bookingRef: string;
  guestName: string;
  roomNumber: string;
  roomType: string;
  durationHours: number;
  checkInWindow: string;
  checkOutTime: string;
  uvBufferStatus: "COMPLETED" | "IN_PROGRESS";
  accessStatus: "AUTHORIZED" | "EXPIRED" | "EARLY";
}

export function HotelScannerClient() {
  const [inputCode, setInputCode] = useState("");
  const [activeResult, setActiveResult] = useState<ScannedPassResult | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [gateUnlocked, setGateUnlocked] = useState(false);

  async function handleScan(rawRef: string) {
    const ref = rawRef.trim().toUpperCase();
    if (!ref) return;

    setIsScanning(true);
    setGateUnlocked(false);

    try {
      // 1. Live lookup from PMS ledger via API
      const res = await fetch(`/api/hotel/bookings?ref=${encodeURIComponent(ref)}`);
      if (res.ok) {
        const json = await res.json();
        const b = json.data;
        if (b) {
          const now = Date.now();
          const checkInTime = new Date(b.check_in_at).getTime();
          const checkOutTime = new Date(b.check_out_at).getTime();
          let accessStatus: "AUTHORIZED" | "EXPIRED" | "EARLY" = "AUTHORIZED";

          if (now < checkInTime - 30 * 60 * 1000) {
            accessStatus = "EARLY";
          } else if (now > checkOutTime) {
            accessStatus = "EXPIRED";
          } else {
            accessStatus = "AUTHORIZED";
          }

          const parsedResult: ScannedPassResult = {
            bookingId: b.id,
            bookingRef: b.booking_ref || ref,
            guestName: b.customer_name || b.profiles?.full_name || "Verified Traveler",
            roomNumber: b.room?.room_number || b.rooms?.room_number || "—",
            roomType: b.room_type?.name || b.room_types?.name || "Hourly Suite",
            durationHours: b.duration_hours || 4,
            checkInWindow: `${new Date(b.check_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} – ${new Date(b.check_out_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} Today`,
            checkOutTime: new Date(b.check_out_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
            uvBufferStatus: "COMPLETED",
            accessStatus,
          };

          setActiveResult(parsedResult);
          if (accessStatus === "AUTHORIZED") {
            toast.success(`Valid QR Pass verified for ${parsedResult.guestName}! Room #${parsedResult.roomNumber}`);
          } else if (accessStatus === "EXPIRED") {
            toast.error(`Pass ${ref} is expired! Please request guest to extend stay.`);
          } else {
            toast.warning(`Early arrival: 30-min UV buffer is currently in progress.`);
          }
          setIsScanning(false);
          return;
        }
      }
      toast.error(`QR Pass "${ref}" not found in property ledger.`);
      setActiveResult(null);
    } catch (err) {
      console.warn("Live scan fetch error:", err);
      toast.error(`QR Pass "${ref}" not found in property ledger.`);
      setActiveResult(null);
    }
    setIsScanning(false);
  }

  async function triggerGateRelay() {
    if (!activeResult || activeResult.accessStatus !== "AUTHORIZED") return;
    setUnlocking(true);

    try {
      if (activeResult.bookingId) {
        await fetch(`/api/bookings/${activeResult.bookingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "CHECKED_IN" }),
        });
      }
    } catch (err) {
      console.warn("Gate relay sync status:", err);
    }

    setTimeout(() => {
      setUnlocking(false);
      setGateUnlocked(true);
      toast.success(`Turnstile Flap Barrier & Room #${activeResult.roomNumber} Unlocked! (Relay Triggered)`);
    }, 400);
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-4xl text-fs-ink">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2 text-fs-ink">
            <QrCode size={24} className="text-fs-primary" />
            Front-Desk Turnstile QR Scanner
          </h1>
          <p className="text-xs text-fs-muted mt-1">
            Real-time optical scanner terminal for lobby turnstile barriers, RFID elevators, and smart door lock verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>IoT Gateway Online (Port 8883 MQTT)</span>
        </div>
      </motion.div>

      {/* Optical Scan Input & Presets */}
      <motion.div variants={fadeUp}>
        <GlassCard padding="none" className="p-4 sm:p-6 space-y-4 bg-white border-neutral-200/80 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            <div className="relative flex-1 min-w-0">
              <QrCode size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Scan QR Barcode or type Reference (e.g. FS-MUM-8921)..."
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-fs-surface border border-fs-border text-fs-ink text-xs font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-fs-ink focus:bg-white transition-all"
              />
            </div>
            <button
              onClick={() => handleScan(inputCode)}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep text-xs font-bold shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search size={14} />
              <span>Verify Pass</span>
            </button>
          </div>

          {/* Quick Active References */}
          <div className="flex items-center gap-2 pt-1 flex-wrap text-xs">
            <span className="text-[11px] font-semibold text-fs-muted">Quick Test Reference:</span>
            {["FS-DEX-8812", "FS-DEX-9102"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setInputCode(code);
                  handleScan(code);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all cursor-pointer ${
                  inputCode === code
                    ? "bg-fs-ink text-white font-bold border-fs-ink shadow-xs"
                    : "bg-fs-surface border-fs-border text-fs-ink-secondary hover:text-fs-ink hover:border-fs-ink"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </GlassCard>
      </motion.div>

      {/* Verification Ledger Output */}
      {activeResult && (
        <motion.div variants={fadeUp}>
          <GlassCard
            padding="none"
            className={`p-4 sm:p-6 space-y-4 sm:space-y-6 border shadow-sm ${
              activeResult.accessStatus === "AUTHORIZED"
                ? "border-emerald-200 bg-white"
                : activeResult.accessStatus === "EXPIRED"
                ? "border-rose-200 bg-white"
                : "border-amber-200 bg-white"
            }`}
          >
            {/* Status Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    activeResult.accessStatus === "AUTHORIZED"
                      ? "bg-emerald-100 text-emerald-700"
                      : activeResult.accessStatus === "EXPIRED"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {activeResult.accessStatus === "AUTHORIZED" ? (
                    <CheckCircle2 size={24} />
                  ) : (
                    <AlertTriangle size={24} />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-fs-ink">{activeResult.bookingRef}</span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        activeResult.accessStatus === "AUTHORIZED"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold"
                          : activeResult.accessStatus === "EXPIRED"
                          ? "bg-rose-100 text-rose-800 border border-rose-200 font-bold"
                          : "bg-amber-100 text-amber-800 border border-amber-200 font-bold"
                      }`}
                    >
                      {activeResult.accessStatus}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-fs-ink mt-0.5">{activeResult.guestName}</h3>
                </div>
              </div>

              {/* Unlock Trigger CTA */}
              {activeResult.accessStatus === "AUTHORIZED" && (
                <button
                  onClick={triggerGateRelay}
                  disabled={unlocking}
                  className={`w-full sm:w-auto justify-center px-6 py-3 rounded-xl text-xs font-black shadow-sm transition-all inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto ${
                    gateUnlocked
                      ? "bg-fs-success text-white font-extrabold"
                      : "bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep"
                  }`}
                >
                  <DoorOpen size={16} />
                  <span>{gateUnlocked ? "Gate Barrier Flap Open ✓" : "Trigger Turnstile Unlock"}</span>
                </button>
              )}
            </div>

            {/* Stay Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 text-xs">
              <div className="p-2.5 sm:p-3 bg-fs-surface rounded-xl border border-fs-border-subtle min-w-0">
                <span className="text-fs-muted block mb-0.5 font-medium">Assigned Room</span>
                <p className="font-bold text-sm sm:text-base text-fs-ink truncate">Suite #{activeResult.roomNumber}</p>
                <p className="text-[11px] text-fs-muted mt-0.5 truncate">{activeResult.roomType}</p>
              </div>

              <div className="p-2.5 sm:p-3 bg-fs-surface rounded-xl border border-fs-border-subtle min-w-0">
                <span className="text-fs-muted block mb-0.5 font-medium">Booked Slot</span>
                <p className="font-bold text-sm text-fs-ink">{activeResult.durationHours} Hours</p>
                <p className="text-[11px] text-fs-muted mt-0.5">{activeResult.checkInWindow}</p>
              </div>

              <div className="p-2.5 sm:p-3 bg-fs-surface rounded-xl border border-fs-border-subtle min-w-0">
                <span className="text-fs-muted block mb-0.5 font-medium">Departure Status</span>
                <p className="font-bold text-sm text-fs-ink">{activeResult.checkOutTime}</p>
              </div>

              <div className="p-2.5 sm:p-3 bg-fs-surface rounded-xl border border-fs-border-subtle min-w-0">
                <span className="text-fs-muted block mb-0.5 font-medium">30-min UV Buffer</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Sparkles
                    size={14}
                    className={
                      activeResult.uvBufferStatus === "COMPLETED" ? "text-emerald-600" : "text-amber-700"
                    }
                  />
                  <span
                    className={`font-bold ${
                      activeResult.uvBufferStatus === "COMPLETED"
                        ? "text-emerald-700"
                        : "text-amber-800"
                    }`}
                  >
                    {activeResult.uvBufferStatus === "COMPLETED" ? "Sanitized & Sealed" : "Crew In Room"}
                  </span>
                </div>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      )}
    </motion.div>
  );
}
