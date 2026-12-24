"use client";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { useHotelSettings, useUpdateHotelSettings } from "@/lib/hooks/use-hotel-partner";
import { Building2, Clock, Landmark, Save, ShieldCheck } from "lucide-react";

export function HotelSettingsClient() {
  const { data: settingsData, isLoading } = useHotelSettings();
  const updateSettings = useUpdateHotelSettings();

  const [hotelId, setHotelId]                 = useState("");
  const [name, setName]                       = useState("");
  const [address, setAddress]                 = useState("");
  const [city, setCity]                       = useState("");
  const [state, setState]                     = useState("");
  const [pincode, setPincode]                 = useState("");
  const [phone, setPhone]                     = useState("");
  const [cleaningBuffer, setCleaning]         = useState("30");
  const [cancellationPolicy, setCancellation] = useState("1_hour");
  const [bankAcc, setBankAcc]                 = useState("");
  const [ifsc, setIfsc]                       = useState("");
  const [gstin, setGstin]                     = useState("");

  // Populate local form state from TanStack Query cache / DB data
  useEffect(() => {
    if (settingsData) {
      if (settingsData.hotel_id) setHotelId(settingsData.hotel_id);
      if (settingsData.name) setName(settingsData.name);
      if (settingsData.address) setAddress(settingsData.address);
      if (settingsData.city) setCity(settingsData.city);
      if (settingsData.state) setState(settingsData.state);
      if (settingsData.pincode) setPincode(settingsData.pincode);
      if (settingsData.phone) setPhone(settingsData.phone);
      if (settingsData.cleaningBuffer) setCleaning(String(settingsData.cleaningBuffer));
      if (settingsData.cancellationPolicy) setCancellation(settingsData.cancellationPolicy);
      if (settingsData.bankAcc) setBankAcc(settingsData.bankAcc);
      if (settingsData.ifsc) setIfsc(settingsData.ifsc);
      if (settingsData.gstin) setGstin(settingsData.gstin);
    }
  }, [settingsData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await updateSettings.mutateAsync({
      hotel_id: hotelId,
      name,
      address,
      city,
      state,
      pincode,
      phone,
      cleaningBuffer,
      cancellationPolicy,
      bankAcc,
      ifsc,
      gstin,
    });
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-4xl text-fs-ink">
      <motion.div variants={fadeUp}>
        <h1 className="text-2xl font-bold tracking-tight text-fs-ink mb-1">Hotel Property Settings</h1>
        <p className="text-sm text-fs-muted">Manage property identity, hourly booking turnaround rules, and payout bank accounts</p>
      </motion.div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Basic Property Details */}
        <motion.div variants={fadeUp}>
          <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 space-y-4 bg-white border-fs-border shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Building2 size={18} className="text-fs-primary" />
              <h2 className="font-bold text-base text-fs-ink">Property Identity</h2>
            </div>
            <Input
              label="Hotel Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Street Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
              <Input
                label="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
                required
              />
              <Input
                label="Pincode"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                required
              />
            </div>
            <div className="max-w-sm">
              <Input
                label="Reception Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </GlassCard>
        </motion.div>

        {/* Operational & Turnaround Rules */}
        <motion.div variants={fadeUp}>
          <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 space-y-4 bg-white border-fs-border shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={18} className="text-fs-primary" />
              <h2 className="font-bold text-base text-fs-ink">Hourly Booking Rules</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label className="text-sm font-medium text-fs-ink-secondary mb-1.5 block">
                  Cancellation Policy
                </label>
                <select
                  value={cancellationPolicy}
                  onChange={(e) => setCancellation(e.target.value)}
                  className="w-full bg-white border border-fs-border rounded-lg px-3 py-2 text-sm text-fs-ink focus:outline-none focus:ring-1 focus:ring-fs-ink"
                >
                  <option value="1_hour">Free cancellation up to 1 hr before check-in</option>
                  <option value="2_hours">Free cancellation up to 2 hrs before check-in</option>
                  <option value="no_refund">Non-refundable (Immediate lock)</option>
                </select>
              </div>
              <Input
                label="Housekeeping Buffer (mins)"
                type="number"
                min="15"
                max="60"
                step="5"
                value={cleaningBuffer}
                onChange={(e) => setCleaning(e.target.value)}
                suffix="mins"
              />
            </div>
            <p className="text-xs text-neutral-500">
              The housekeeping buffer is automatically added to the room calendar post-checkout to ensure the 30-min UV-C disinfection protocol is strictly observed.
            </p>
          </GlassCard>
        </motion.div>

        {/* Banking and GST */}
        <motion.div variants={fadeUp}>
          <GlassCard padding="none" className="p-4 sm:p-6 lg:p-8 space-y-4 bg-white border-neutral-200/80 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Landmark size={18} className="text-fs-success" />
              <h2 className="font-bold text-base text-fs-ink">Payout Bank Account & GSTIN</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <Input
                label="Bank Account Number"
                value={bankAcc}
                onChange={(e) => setBankAcc(e.target.value)}
                required
              />
              <Input
                label="IFSC Code"
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value)}
                required
              />
            </div>
            <div className="max-w-sm">
              <Input
                label="GSTIN Number"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                required
              />
            </div>
          </GlassCard>
        </motion.div>

        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2 text-xs text-neutral-500">
            <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0 mt-0.5 sm:mt-0" />
            <span>Bank account and payout details are encrypted and PCI-compliant</span>
          </div>
          <Button type="submit" loading={updateSettings.isPending} className="w-full sm:w-auto justify-center gap-2 bg-gradient-to-r from-fs-primary to-fs-primary-hover text-white hover:from-fs-primary-hover hover:to-fs-primary-deep shadow-sm cursor-pointer">
            <Save size={16} /> Save Hotel Settings
          </Button>
        </motion.div>
      </form>
    </motion.div>
  );
}
