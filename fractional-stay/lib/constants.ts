/**
 * FractionalStay Application-wide Constants & Business Rules
 * Senior Developer Standard: Single source of truth for platform parameters.
 */

export const APP_CONFIG = {
  name: "FractionalStay",
  tagline: "Ultra-Flexible Hourly Stays & Day Passes",
  currency: "INR",
  currencySymbol: "₹",
  locale: "en-IN",
  supportEmail: "concierge@fractionalstay.com",
  defaultDurationHours: 4,
  minBookingDurationHours: 1,
  maxBookingDurationHours: 12,
  gracePeriodMinutes: 15,
  platformFeeRate: 0.10, // 10% platform commission rate (deducted from hotel payout)
  gstRate: 0.18,          // 18% statutory GST
} as const;

export const POPULAR_CITIES = [
  "All Cities",
  "Mumbai",
  "Bengaluru",
  "Delhi NCR",
  "Hyderabad",
  "Goa",
  "Pune",
  "Chennai",
] as const;

export const CURATED_TIME_SLOTS = [
  { label: "09:00 AM", value: "09:00", period: "Morning" },
  { label: "10:30 AM", value: "10:30", period: "Morning" },
  { label: "12:00 PM", value: "12:00", period: "Midday" },
  { label: "01:30 PM", value: "13:30", period: "Midday" },
  { label: "03:00 PM", value: "15:00", period: "Afternoon" },
  { label: "04:30 PM", value: "16:30", period: "Afternoon" },
  { label: "06:00 PM", value: "18:00", period: "Evening" },
  { label: "08:00 PM", value: "20:00", period: "Evening" },
] as const;

export const DURATION_PACKAGES = [
  { hours: 2, label: "2h", tag: "Power Rest", desc: "Shower, refresh & short power nap" },
  { hours: 4, label: "4h", tag: "Focus Work", popular: true, desc: "High-speed WiFi, desk & quiet workspace" },
  { hours: 6, label: "6h", tag: "Transit Layover", desc: "Long flight connection or train transit" },
  { hours: 8, label: "8h", tag: "Full Day Pass", desc: "Full workday suite access from 10 AM to 6 PM" },
] as const;

export const CANCELLATION_POLICIES = {
  "1_hour": {
    label: "Super Flexible",
    description: "Full refund up to 1 hour before scheduled check-in time",
    refundPercentage: 100,
  },
  "2_hours": {
    label: "Standard Flexible",
    description: "Full refund up to 2 hours before scheduled check-in time",
    refundPercentage: 100,
  },
  no_refund: {
    label: "Non-refundable",
    description: "Special discounted rate; no refund upon cancellation",
    refundPercentage: 0,
  },
} as const;

export const GROUND_RULES = [
  { title: "Strict Hourly Turnover", desc: "Check-out on time ensures 30-min UV sanitization for incoming guests" },
  { title: "Govt ID at Turnstile", desc: "Primary guest must show Aadhaar, Passport, or DL on first scan" },
  { title: "Quiet Hours Compliance", desc: "Work sprint & rest friendly environment; keep hallway noise minimal" },
] as const;
