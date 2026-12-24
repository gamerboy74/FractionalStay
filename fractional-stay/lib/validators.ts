/**
 * FractionalStay Validation Engine
 * Senior Developer Standard: Explicit, pure validation functions with descriptive errors.
 */

import { ValidationError } from "./errors";

export interface BookingValidationInput {
  date: string;
  checkInTime: string;
  durationHours: number;
  minHours: number;
  maxHours: number;
  guestsCount: number;
  maxCapacity: number;
}

export function validateBookingRequest(input: BookingValidationInput): void {
  const { date, checkInTime, durationHours, minHours, maxHours, guestsCount, maxCapacity } = input;

  // 1. Date presence
  if (!date || !date.trim()) {
    throw new ValidationError("Check-in date is required.");
  }

  // 2. Date not in past (day granularity)
  const todayIso = new Date().toISOString().slice(0, 10);
  if (date < todayIso) {
    throw new ValidationError("Check-in date cannot be in the past.");
  }

  // 3. Time format
  if (!checkInTime || !/^\d{2}:\d{2}$/.test(checkInTime)) {
    throw new ValidationError("Check-in time must be in HH:MM format.");
  }

  // 4. Duration bounds
  if (durationHours < minHours) {
    throw new ValidationError(`Minimum stay duration for this room is ${minHours} hours.`);
  }
  if (durationHours > maxHours) {
    throw new ValidationError(`Maximum stay duration for this room is ${maxHours} hours.`);
  }

  // 5. Capacity
  if (guestsCount < 1) {
    throw new ValidationError("Booking requires at least 1 guest.");
  }
  if (guestsCount > maxCapacity) {
    throw new ValidationError(`This room accommodates a maximum of ${maxCapacity} guests.`);
  }
}

export function validatePhone(phone: string): boolean {
  // Supports standard 10-digit mobile number optionally prefixed with +91 or 0
  return /^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$/.test(phone.trim());
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
