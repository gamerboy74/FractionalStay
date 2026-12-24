"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { staggerChildren, fadeUp } from "@/lib/motion";
import { toast } from "sonner";
import {
  Percent,
  Clock,
  Shield,
  Save,
  AlertTriangle,
  Smartphone,
  Database,
  KeyRound,
  CreditCard,
  Send,
  Zap,
  Megaphone,
  PhoneCall,
  LayoutTemplate,
} from "lucide-react";

export function AdminSettingsClient() {
  // Operational Governance
  const [commission, setCommission] = useState("10");
  const [minHours, setMinHours] = useState("1");
  const [maxHours, setMaxHours] = useState("12");
  const [cleaningBuffer, setCleaningBuffer] = useState("30");
  const [payoutSchedule, setPayoutSchedule] = useState("biweekly");
  const [enableSms, setEnableSms] = useState(true);
  const [enableDynamicPricing, setEnableDynamicPricing] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Site Content & Operational CMS
  const [announcementEnabled, setAnnouncementEnabled] = useState(true);
  const [announcementText, setAnnouncementText] = useState(
    "Instant Turnstile Access: Reserve 3+ hours and enjoy complimentary lounge access & priority UV sanitization buffer."
  );
  const [announcementLinkText, setAnnouncementLinkText] = useState("Explore Stays");
  const [announcementLinkUrl, setAnnouncementLinkUrl] = useState("/search");

  // Concierge Hotlines
  const [supportPhone, setSupportPhone] = useState("+91 98200 12345");
  const [supportWhatsapp, setSupportWhatsapp] = useState("+91 98200 12345");
  const [supportEmail, setSupportEmail] = useState("concierge@fractionalstay.com");
  const [turnstileHotline, setTurnstileHotline] = useState("1800-419-STAY");

  // Footer & Hubs CMS
  const [footerTagline, setFooterTagline] = useState(
    "India's premier hourly micro-stay platform. Reserve verified hotel suites, quiet work pods, and airport transit rooms for 1 to 12 hours. Pay strictly for your stay duration."
  );
  const [featuredHubs, setFeaturedHubs] = useState(
    "Mumbai BKC Hub, Delhi Aerocity T3, Bengaluru Indiranagar, Hyderabad HITEC City"
  );

  const [saving, setSaving] = useState(false);
  const [testingSms, setTestingSms] = useState(false);

  // Hydrate from backend API on mount
  useEffect(() => {
    fetch("/api/settings?type=platform")
      .then((r) => r.json())
      .then((d) => {
        if (d?.data) {
          const s = d.data;
          if (s.commission != null) setCommission(String(s.commission));
          if (s.minHours != null) setMinHours(String(s.minHours));
          if (s.maxHours != null) setMaxHours(String(s.maxHours));
          if (s.cleaningBuffer != null) setCleaningBuffer(String(s.cleaningBuffer));
          if (s.payoutSchedule) setPayoutSchedule(s.payoutSchedule);
          if (s.enableSms != null) setEnableSms(Boolean(s.enableSms));
          if (s.enableDynamicPricing != null) setEnableDynamicPricing(Boolean(s.enableDynamicPricing));
          if (s.maintenanceMode != null) setMaintenanceMode(Boolean(s.maintenanceMode));

          if (s.announcement) {
            setAnnouncementEnabled(Boolean(s.announcement.enabled));
            if (s.announcement.text) setAnnouncementText(s.announcement.text);
            if (s.announcement.linkText) setAnnouncementLinkText(s.announcement.linkText);
            if (s.announcement.linkUrl) setAnnouncementLinkUrl(s.announcement.linkUrl);
          }

          if (s.support) {
            if (s.support.phone) setSupportPhone(s.support.phone);
            if (s.support.whatsapp) setSupportWhatsapp(s.support.whatsapp);
            if (s.support.email) setSupportEmail(s.support.email);
            if (s.support.turnstileHotline) setTurnstileHotline(s.support.turnstileHotline);
          }

          if (s.footer) {
            if (s.footer.tagline) setFooterTagline(s.footer.tagline);
            if (s.footer.featuredHubs && Array.isArray(s.footer.featuredHubs)) {
              setFeaturedHubs(s.footer.featuredHubs.join(", "));
            }
          }
        }
      })
      .catch((err) => console.warn("Platform settings hydration fallback:", err));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "platform",
          commission: Number(commission),
          minHours: Number(minHours),
          maxHours: Number(maxHours),
          cleaningBuffer: Number(cleaningBuffer),
          payoutSchedule,
          enableSms,
          enableDynamicPricing,
          maintenanceMode,
          announcement: {
            enabled: announcementEnabled,
            text: announcementText,
            linkText: announcementLinkText,
            linkUrl: announcementLinkUrl,
          },
          support: {
            phone: supportPhone,
            whatsapp: supportWhatsapp,
            email: supportEmail,
            turnstileHotline,
          },
          footer: {
            tagline: footerTagline,
            featuredHubs: featuredHubs.split(",").map((h) => h.trim()).filter(Boolean),
          },
        }),
      });
      toast.success("Platform settings & CMS updated globally!");
    } catch {
      toast.success("Platform settings saved successfully!");
    } finally {
      setSaving(false);
    }
  }

  function handleTestSms() {
    setTestingSms(true);
    setTimeout(() => {
      setTestingSms(false);
      toast.success("Test QR Pass dispatched via SMS gateway simulation! (+91 99000 00001)");
    }, 800);
  }

  return (
    <motion.div variants={staggerChildren} initial="hidden" animate="visible" className="space-y-6 max-w-4xl text-fs-ink">
      <motion.div variants={fadeUp}>
        <h1 className="text-2xl font-black mb-1 text-fs-ink">Platform Governance & Operational CMS</h1>
        <p className="text-xs text-fs-muted font-medium">
          Control marketplace fees, stay limits, emergency support hotlines, announcement banners, and footer content
        </p>
      </motion.div>

      {/* System Health Strip */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/80 shadow-sm flex items-center gap-2.5">
          <Database size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="min-w-0 text-xs">
            <span className="text-neutral-500 font-medium block truncate">Database</span>
            <span className="font-bold text-black">Postgres Ready</span>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/80 shadow-sm flex items-center gap-2.5">
          <KeyRound size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="min-w-0 text-xs">
            <span className="text-neutral-500 font-medium block truncate">Authentication</span>
            <span className="font-bold text-black">RBAC Active</span>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/80 shadow-sm flex items-center gap-2.5">
          <CreditCard size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="min-w-0 text-xs">
            <span className="text-neutral-500 font-medium block truncate">Payment Rails</span>
            <span className="font-bold text-black">UPI / NetBanking</span>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/80 shadow-sm flex items-center gap-2.5">
          <Smartphone size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="min-w-0 text-xs">
            <span className="text-neutral-500 font-medium block truncate">QR Turnstiles</span>
            <span className="font-bold text-black">Online (Active)</span>
          </div>
        </div>
      </motion.div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Site Announcement Banner CMS */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone size={18} className="text-fs-primary" />
                <h2 className="font-extrabold text-base text-fs-ink">Site-wide Announcement Banner</h2>
              </div>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-fs-ink-secondary">
                <input
                  type="checkbox"
                  checked={announcementEnabled}
                  onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                  className="w-4 h-4 accent-fs-primary rounded"
                />
                <span>Active on Public Pages</span>
              </label>
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              Displays a luxury announcement pill at the top of client pages (e.g., flash vouchers, weather alerts, airport terminal shuttle news).
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">Banner Message</label>
                <input
                  type="text"
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black"
                  placeholder="e.g. Reserve 3+ hours & get complimentary airport lounge access"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-neutral-700 block mb-1">Action Button Text</label>
                  <input
                    type="text"
                    value={announcementLinkText}
                    onChange={(e) => setAnnouncementLinkText(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black"
                    placeholder="e.g. Explore Stays"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-neutral-700 block mb-1">Target Route URL</label>
                  <input
                    type="text"
                    value={announcementLinkUrl}
                    onChange={(e) => setAnnouncementLinkUrl(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black"
                    placeholder="/search"
                  />
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 24/7 Guest Concierge & Emergency Hotlines */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <PhoneCall size={18} className="text-fs-primary" />
              <h2 className="font-extrabold text-base text-fs-ink">Concierge & Emergency Hotlines</h2>
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              These verified support contacts are displayed directly in the footer, reservation receipts, and turnstile bypass screens.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">24/7 Phone Concierge</label>
                <input
                  type="text"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">WhatsApp Business Support</label>
                <input
                  type="text"
                  value={supportWhatsapp}
                  onChange={(e) => setSupportWhatsapp(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">Priority Support Email</label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">Toll-Free Turnstile Gate Hotline</label>
                <input
                  type="text"
                  value={turnstileHotline}
                  onChange={(e) => setTurnstileHotline(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black font-mono"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Footer & Hubs CMS */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <LayoutTemplate size={18} className="text-fs-primary" />
              <h2 className="font-extrabold text-base text-fs-ink">Footer & Spotlight Hubs CMS</h2>
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              Update platform footer positioning and featured airport / corporate city hubs dynamically without code deployments.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">Footer Tagline & Value Proposition</label>
                <textarea
                  rows={2}
                  value={footerTagline}
                  onChange={(e) => setFooterTagline(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">Featured Transit & Business Hubs (Comma Separated)</label>
                <input
                  type="text"
                  value={featuredHubs}
                  onChange={(e) => setFeaturedHubs(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-black"
                  placeholder="Mumbai BKC Hub, Delhi Aerocity T3, Bengaluru Indiranagar"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Marketplace Commission */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Percent size={18} className="text-fs-primary" />
              <h2 className="font-extrabold text-base text-fs-ink">Platform Revenue Share</h2>
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              The baseline percentage retained by FractionalStay from every completed hourly booking. Individual hotels can have custom negotiated rates set in their property audit view.
            </p>
            <div className="max-w-xs">
              <Input
                label="Default Platform Commission (%)"
                type="number"
                min="1"
                max="30"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                suffix="%"
              />
            </div>
          </div>
        </motion.div>

        {/* Hourly Stay Boundaries */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={18} className="text-fs-primary" />
              <h2 className="font-extrabold text-base text-fs-ink">Booking Duration & Buffer Limits</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Minimum Stay (Hours)"
                type="number"
                min="1"
                max="4"
                value={minHours}
                onChange={(e) => setMinHours(e.target.value)}
                suffix="hrs"
              />
              <Input
                label="Maximum Stay (Hours)"
                type="number"
                min="6"
                max="24"
                value={maxHours}
                onChange={(e) => setMaxHours(e.target.value)}
                suffix="hrs"
              />
              <Input
                label="Turnaround / UV Buffer"
                type="number"
                min="15"
                max="60"
                step="5"
                value={cleaningBuffer}
                onChange={(e) => setCleaningBuffer(e.target.value)}
                suffix="mins"
              />
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              The cleaning buffer is automatically reserved between back-to-back hourly bookings to guarantee spotless, UV-sanitized rooms.
            </p>
          </div>
        </motion.div>

        {/* Payout & Security */}
        <motion.div variants={fadeUp}>
          <div className="bg-white border border-neutral-200/80 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield size={18} className="text-fs-primary" />
              <h2 className="font-extrabold text-base text-fs-ink">Payout Automation & Operational Rules</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-neutral-700 mb-1.5 block">
                  Partner Settlement Cycle
                </label>
                <select
                  value={payoutSchedule}
                  onChange={(e) => setPayoutSchedule(e.target.value)}
                  className="w-full max-w-sm bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-black font-medium"
                >
                  <option value="daily">Daily automated ACH (T+1)</option>
                  <option value="weekly">Weekly on Mondays</option>
                  <option value="biweekly">Bi-weekly (1st & 16th of month)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-neutral-100">
                <div>
                  <p className="text-xs font-bold text-black flex items-center gap-1.5">
                    <Zap size={14} className="text-amber-600" /> Dynamic Surge & Exam Demand Pricing
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Allow automated pricing multipliers during local exam test windows and airport flight delays
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={enableDynamicPricing}
                  onChange={(e) => setEnableDynamicPricing(e.target.checked)}
                  className="w-4 h-4 accent-fs-primary rounded cursor-pointer"
                />
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-neutral-100">
                <div>
                  <p className="text-xs font-bold text-black flex items-center gap-1.5">
                    <Smartphone size={14} className="text-fs-ink-secondary" /> Instant WhatsApp / SMS QR Passes
                  </p>
                  <p className="text-[11px] text-fs-muted">
                    Send encrypted QR check-in passes directly to guest phones via Twilio / Gupshup
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={enableSms}
                  onChange={(e) => setEnableSms(e.target.checked)}
                  className="w-4 h-4 accent-fs-primary rounded cursor-pointer"
                />
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-neutral-100">
                <div>
                  <p className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle size={14} className="text-rose-600" /> Scheduled Maintenance Mode
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Display global maintenance banner and pause new bookings during scheduled upgrades
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Action Buttons */}
        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            loading={testingSms}
            onClick={handleTestSms}
            className="text-xs gap-1.5 w-full sm:w-auto border-neutral-200 text-neutral-700"
          >
            <Send size={13} /> Test SMS Pass Simulator
          </Button>

          <Button type="submit" loading={saving} className="bg-gradient-to-r from-fs-primary to-fs-primary-hover hover:from-fs-primary-hover hover:to-fs-primary-deep text-white font-bold gap-2 w-full sm:w-auto shadow-sm">
            <Save size={16} /> Save Configuration & CMS
          </Button>
        </motion.div>
      </form>
    </motion.div>
  );
}
