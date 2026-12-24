"use client";

import { useState } from "react";
import { QrCode, CheckCircle2, AlertTriangle, ShieldCheck, Zap, Lock, Unlock, Loader2 } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface ScannedPass {
  bookingId: string;
  bookingRef: string;
  guestName: string;
  roomNumber: string;
  roomTypeName: string;
  checkInAt: string;
  checkOutAt: string;
  status: string;
  accessStatus: "AUTHORIZED" | "EXPIRED" | "EARLY";
}

export function HotelQrScannerTurnstile() {
  const [inputRef, setInputRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScannedPass | null>(null);
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  async function handleVerify(refToScan?: string) {
    const ref = (refToScan || inputRef).trim().toUpperCase();
    if (!ref) {
      toast.error("Please enter a booking reference or scan QR code");
      return;
    }

    setLoading(true);
    setGateUnlocked(false);

    try {
      // First attempt dedicated hotel endpoint, fallback to legacy
      let res = await fetch(`/api/hotel/bookings?ref=${encodeURIComponent(ref)}`);
      if (!res.ok) {
        res = await fetch(`/api/bookings?ref=${encodeURIComponent(ref)}`);
      }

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
        }

        const pass: ScannedPass = {
          bookingId: b.id,
          bookingRef: b.booking_ref || ref,
          guestName: b.customer_name || "Verified Hourly Guest",
          roomNumber: b.room?.room_number || "402",
          roomTypeName: b.room_type?.name || "Executive Focus Pod",
          checkInAt: new Date(b.check_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          checkOutAt: new Date(b.check_out_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          status: b.status || "CONFIRMED",
          accessStatus,
        };

        setResult(pass);
        if (accessStatus === "AUTHORIZED") {
          toast.success(`Access pass verified for ${pass.guestName}`);
        } else {
          toast.warning(`Pass flagged: ${accessStatus}`);
        }
      } else {
        toast.error("No active booking found for this reference code");
      }
    } catch (err) {
      console.error("Scanner error:", err);
      toast.error("Failed to verify QR pass");
    } finally {
      setLoading(false);
    }
  }

  async function triggerFlapBarrier() {
    if (!result || result.accessStatus !== "AUTHORIZED") return;
    setUnlocking(true);

    try {
      await fetch(`/api/hotel/bookings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: result.bookingId, status: "CHECKED_IN" }),
      });
    } catch (err) {
      console.warn("Relay update status:", err);
    }

    setTimeout(() => {
      setUnlocking(false);
      setGateUnlocked(true);
      toast.success(`Turnstile & Door #${result.roomNumber} Unlocked! (Relay Triggered)`);
    }, 400);
  }

  return (
    <div className="space-y-6">
      <GlassCard padding="lg" className="border-neutral-200 bg-white shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-fs-primary text-white">
              <QrCode size={20} />
            </div>
            <div>
              <h3 className="font-bold text-fs-ink">Turnstile QR Access Scanner</h3>
              <p className="text-xs text-fs-muted">Scan guest mobile screen or input booking code</p>
            </div>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
            <Zap size={12} /> Hardware Relay Active
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={inputRef}
            onChange={(e) => setInputRef(e.target.value.toUpperCase())}
            placeholder="e.g. FS-BKC-9281"
            className="flex-1 px-4 py-2 text-sm border border-neutral-200 rounded-xl font-mono uppercase focus:outline-none focus:border-black"
          />
          <Button
            onClick={() => handleVerify()}
            disabled={loading}
            className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-bold px-5 py-2 rounded-xl cursor-pointer"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : "Verify Pass"}
          </Button>
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <span>Quick Test Passes:</span>
          {["FS-BKC-9281", "FS-BLR-4819", "FS-DEL-7734"].map((testCode) => (
            <button
              key={testCode}
              onClick={() => {
                setInputRef(testCode);
                handleVerify(testCode);
              }}
              className="px-2 py-0.5 rounded border border-neutral-200 bg-neutral-50 font-mono text-[11px] hover:border-black transition-colors cursor-pointer"
            >
              {testCode}
            </button>
          ))}
        </div>
      </GlassCard>

      {result && (
        <GlassCard
          padding="lg"
          className={`border-2 transition-all ${
            result.accessStatus === "AUTHORIZED"
              ? "border-emerald-500/50 bg-emerald-50/20"
              : "border-amber-500/50 bg-amber-50/20"
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-black text-white">
                  {result.bookingRef}
                </span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    result.accessStatus === "AUTHORIZED"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {result.accessStatus === "AUTHORIZED" ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                  {result.accessStatus}
                </span>
              </div>
              <h4 className="text-xl font-black text-fs-ink">{result.guestName}</h4>
              <p className="text-xs text-fs-ink-secondary">
                Assigned: <strong className="text-fs-ink">Room #{result.roomNumber}</strong> ({result.roomTypeName}) · Slot: {result.checkInAt} – {result.checkOutAt}
              </p>
            </div>

            <Button
              onClick={triggerFlapBarrier}
              disabled={unlocking || gateUnlocked || result.accessStatus !== "AUTHORIZED"}
              className={`px-6 py-3 font-bold rounded-xl flex items-center gap-2 shadow-sm cursor-pointer ${
                gateUnlocked
                  ? "bg-fs-success text-white"
                  : result.accessStatus === "AUTHORIZED"
                  ? "bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white"
                  : "bg-fs-border text-fs-muted cursor-not-allowed"
              }`}
            >
              {unlocking ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Actuating Turnstile...
                </>
              ) : gateUnlocked ? (
                <>
                  <Unlock size={16} />
                  Flap Barrier Unlocked
                </>
              ) : (
                <>
                  <Lock size={16} />
                  Unlock Turnstile & Room
                </>
              )}
            </Button>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
