import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { format } from "date-fns";
import type { Addon, PriceBreakdown } from "@/types";

function getLocalToday(): string {
  return format(new Date(), "yyyy-MM-dd");
}

interface BookingStep {
  hotel_id: string;
  hotel_name: string;
  room_type_id: string;
  room_type_name: string;
  room_image: string;
  base_hourly_rate: number;
  min_hours: number;
  max_hours: number;
}

interface BookingState {
  step: number;
  hotelContext: BookingStep | null;
  // Step 1: time selection
  date: string;
  check_in_time: string;    // "HH:MM"
  duration_hours: number;
  guests_count: number;
  // Step 2: addons
  selected_addons: { addon: Addon; quantity: number }[];
  discount_code: string;
  // Step 3: price breakdown (from server)
  price_breakdown: PriceBreakdown | null;
  booking_id: string | null;
  client_secret: string | null;
}

interface BookingActions {
  setHotelContext: (ctx: BookingStep) => void;
  setDate: (date: string) => void;
  setCheckInTime: (time: string) => void;
  setDurationHours: (h: number) => void;
  setGuestsCount: (n: number) => void;
  toggleAddon: (addon: Addon) => void;
  setDiscountCode: (code: string) => void;
  setPriceBreakdown: (pb: PriceBreakdown) => void;
  setBookingCreated: (bookingId: string, clientSecret: string) => void;
  nextStep: () => void;
  prevStep: () => void;
  reset: () => void;
}

const makeInitialState = (): BookingState => ({
  step: 1,
  hotelContext: null,
  date: getLocalToday(),
  check_in_time: "10:00",
  duration_hours: 2,
  guests_count: 1,
  selected_addons: [],
  discount_code: "",
  price_breakdown: null,
  booking_id: null,
  client_secret: null,
});

export const useBookingStore = create<BookingState & BookingActions>()(
  immer((set) => ({
    ...makeInitialState(),
    setHotelContext: (ctx) => set((s) => { s.hotelContext = ctx; }),
    setDate: (date) => set((s) => { s.date = date; }),
    setCheckInTime: (time) => set((s) => { s.check_in_time = time; }),
    setDurationHours: (h) => set((s) => { s.duration_hours = h; }),
    setGuestsCount: (n) => set((s) => { s.guests_count = n; }),
    toggleAddon: (addon) =>
      set((s) => {
        const idx = s.selected_addons.findIndex((a) => a.addon.id === addon.id);
        if (idx >= 0) s.selected_addons.splice(idx, 1);
        else s.selected_addons.push({ addon, quantity: 1 });
      }),
    setDiscountCode: (code) => set((s) => { s.discount_code = code; }),
    setPriceBreakdown: (pb) => set((s) => { s.price_breakdown = pb; }),
    setBookingCreated: (bookingId, clientSecret) =>
      set((s) => { s.booking_id = bookingId; s.client_secret = clientSecret; }),
    nextStep: () => set((s) => { s.step = Math.min(s.step + 1, 3); }),
    prevStep: () => set((s) => { s.step = Math.max(s.step - 1, 1); }),
    reset: () => set(() => makeInitialState()),
  }))
);
