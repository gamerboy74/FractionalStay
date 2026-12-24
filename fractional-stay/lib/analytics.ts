/**
 * FractionalStay Product Analytics & Conversion Telemetry
 * 
 * Provides type-safe event tracking across key user journeys
 * (Search, Hourly Selection, Room Inspection, Checkout & Instant QR Check-in).
 */

import { logger } from "./logger";

export type AnalyticsEvent =
  | { name: "search_performed"; properties: { city?: string; date?: string; duration?: number; time?: string } }
  | { name: "hotel_viewed"; properties: { hotelId: string; hotelName: string; city: string } }
  | { name: "slot_selected"; properties: { hotelId: string; slot: string; duration: number } }
  | { name: "duration_changed"; properties: { hotelId?: string; duration: number } }
  | { name: "addon_toggled"; properties: { addonId: string; name: string; price: number; selected: boolean } }
  | { name: "checkout_initiated"; properties: { hotelId: string; roomId: string; amount: number; duration: number } }
  | { name: "booking_confirmed"; properties: { bookingRef: string; hotelId: string; totalAmount: number } }
  | { name: "filter_applied"; properties: { filterType: string; value: unknown } };

class AnalyticsTracker {
  private log = logger.child("Analytics");

  /**
   * Dispatches an event to registered analytics sinks
   */
  track<E extends AnalyticsEvent>(event: E) {
    this.log.debug(`Event tracked: ${event.name}`, event.properties);

    // 1. Google Analytics (gtag.js) compatibility
    if (typeof window !== "undefined" && (window as unknown as { gtag?: Function }).gtag) {
      try {
        (window as unknown as { gtag: Function }).gtag("event", event.name, event.properties);
      } catch (err) {
        this.log.warn("gtag dispatch failed", err);
      }
    }

    // 2. Custom Window Event for Local State Listeners
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("fs_analytics", {
          detail: event,
        })
      );
    }
  }
}

export const analytics = new AnalyticsTracker();
