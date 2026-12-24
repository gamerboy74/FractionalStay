import { create } from "zustand";
import { persist, devtools } from "zustand/middleware";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
export interface HotelProfile {
  hostName:           string;
  businessName:       string;
  bio:                string;
  phone:              string;
  email:              string;
  gstin:              string;
  hotelName:          string;
  city:               string;
  isLive:             boolean;
  staysCompleted:     number;
  rating:             number;
  reviewsCount:       number;
  responseRate:       string;
  uvBufferAdherence:  string;
  superhostRank:      string;
  hostId?:            string;
  hotelId?:           string;
  id_verified?:       boolean;
  avatarUrl?:         string | null;
  verificationStatus?: "DRAFT" | "PENDING_VERIFICATION" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED";
  category?:           string;
  adminNotes?:         string | null;
}

export interface HotelSettings {
  hotel_id:           string;
  name:               string;
  address:            string;
  city:               string;
  state:              string;
  pincode:            string;
  phone:              string;
  cleaningBuffer:     string;
  cancellationPolicy: string;
  bankAcc:            string;
  ifsc:               string;
  gstin:              string;
}

export interface HotelDashboardStats {
  hotelId:       string;
  hotelName:     string;
  city:          string;
  isActive:      boolean;
  approvedAt:    string | null;
  roomCount:     number;
  todayRevenue:  number;
  weekRevenue:   number;
  activeNow:     number;
  todayTotal:    number;
}

interface HotelPartnerState {
  // Cached profile and settings (persisted across navigation)
  profile:           HotelProfile | null;
  settings:          HotelSettings | null;
  dashboardStats:    HotelDashboardStats | null;

  // Actions
  setProfile:        (p: HotelProfile) => void;
  patchProfile:      (partial: Partial<HotelProfile>) => void;
  setSettings:       (s: HotelSettings) => void;
  patchSettings:     (partial: Partial<HotelSettings>) => void;
  setDashboardStats: (s: HotelDashboardStats) => void;
  reset:             () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────────────────────────────────────
export const useHotelPartnerStore = create<HotelPartnerState>()(
  devtools(
    persist(
      (set) => ({
        profile:           null,
        settings:          null,
        dashboardStats:    null,

        setProfile:        (profile)        => set({ profile }, false, "setProfile"),
        patchProfile:      (partial)        => set((s) => ({ profile: s.profile ? { ...s.profile, ...partial } : null }), false, "patchProfile"),
        setSettings:       (settings)       => set({ settings }, false, "setSettings"),
        patchSettings:     (partial)        => set((s) => ({ settings: s.settings ? { ...s.settings, ...partial } : null }), false, "patchSettings"),
        setDashboardStats: (dashboardStats) => set({ dashboardStats }, false, "setDashboardStats"),
        reset:             ()               => set({ profile: null, settings: null, dashboardStats: null }, false, "reset"),
      }),
      {
        name: "fs_hotel_partner",
        // Persist non-sensitive display summary only (never persist bank account, IFSC, GSTIN, or PII in localStorage)
        partialize: (s: HotelPartnerState) => ({
          profile: s.profile
            ? {
                hotelId: s.profile.hotelId,
                hotelName: s.profile.hotelName,
                city: s.profile.city,
                isLive: s.profile.isLive,
                verificationStatus: s.profile.verificationStatus,
              }
            : null,
        }),
      },
    ),
    { name: "HotelPartnerStore" },
  ),
);
