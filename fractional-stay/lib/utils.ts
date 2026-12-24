import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO } from 'date-fns';

/** Sanitize a redirect path to prevent open redirects (only relative same-origin paths allowed). */
export function sanitizeRedirectPath(
  path: string | null | undefined,
  fallback = "/"
): string {
  if (!path || typeof path !== "string") return fallback;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a UTC ISO string for display in local time */
export function formatLocalTime(isoString: string, fmt = 'h:mm a'): string {
  try {
    const parsed = parseISO(isoString);
    if (isNaN(parsed.getTime())) return isoString;
    return format(parsed, fmt);
  } catch {
    return isoString;
  }
}

export function formatLocalDate(isoString: string, fmt = 'dd MMM yyyy'): string {
  try {
    const parsed = parseISO(isoString);
    if (isNaN(parsed.getTime())) return isoString;
    return format(parsed, fmt);
  } catch {
    return isoString;
  }
}

export function formatDateTime(isoString: string): string {
  try {
    const parsed = parseISO(isoString);
    if (isNaN(parsed.getTime())) return isoString;
    return format(parsed, 'dd MMM yyyy, h:mm a');
  } catch {
    return isoString;
  }
}

/** Build a TIMESTAMPTZ string from a date and a "HH:MM" time string safely */
export function buildCheckInAt(date?: string | null, time?: string | null): string {
  try {
    const now = new Date();
    const today = !isNaN(now.getTime()) ? now.toISOString().slice(0, 10) : "2026-10-04";
    const cleanDate = date && typeof date === "string" && date.trim() ? date.trim() : today;
    let cleanTime = time && typeof time === "string" && time.trim() ? time.trim() : "10:00";

    // Handle 12-hour AM/PM format (e.g. "10:30 AM" or "02:00 PM")
    if (cleanTime.toUpperCase().includes("AM") || cleanTime.toUpperCase().includes("PM")) {
      const isPM = cleanTime.toUpperCase().includes("PM");
      const raw = cleanTime.replace(/(AM|PM)/gi, "").trim();
      const parts = raw.split(":");
      let h = parseInt(parts[0] || "10", 10);
      const m = parseInt(parts[1] || "0", 10);
      if (isNaN(h)) h = 10;
      if (isPM && h < 12) h += 12;
      if (!isPM && h === 12) h = 0;
      cleanTime = `${String(h).padStart(2, "0")}:${String(isNaN(m) ? 0 : m).padStart(2, "0")}`;
    }

    const segments = cleanTime.split(":");
    let h = 10;
    let m = 0;
    if (segments.length >= 2) {
      h = parseInt(segments[0] || "10", 10) || 0;
      m = parseInt(segments[1] || "0", 10) || 0;
    }
    const formattedTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;

    const parsed = new Date(`${cleanDate}T${formattedTime}`);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }

    const parsedDate = new Date(cleanDate);
    if (!isNaN(parsedDate.getTime())) {
      parsedDate.setHours(h, m, 0, 0);
      if (!isNaN(parsedDate.getTime())) {
        return parsedDate.toISOString();
      }
    }
  } catch {
    // fallback
  }

  return new Date().toISOString();
}

export function buildCheckOutAt(checkInIso: string, durationHours: number): string {
  const dur = typeof durationHours === "number" && !isNaN(durationHours) && durationHours > 0 ? durationHours : 2;
  try {
    const d = new Date(checkInIso);
    if (!isNaN(d.getTime())) {
      d.setTime(d.getTime() + dur * 3600 * 1000);
      return d.toISOString();
    }
  } catch {
    // fallback
  }
  const fallback = new Date();
  fallback.setTime(fallback.getTime() + dur * 3600 * 1000);
  return fallback.toISOString();
}

/** Format currency in INR */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Generate a simple avatar fallback */
export function getInitials(name: string | null): string {
  if (!name) return 'U';
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

/** Pluralise a word */
export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

/** Clamp a number between min and max */
export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

/** Convert hours to "Xh Ym" display */
export function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Truncate text */
export function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + '…';
}

/** Star rating array helper */
export function starsArray(rating: number, max = 5): ('full' | 'empty')[] {
  return Array.from({ length: max }, (_, i) => (i < Math.round(rating) ? 'full' : 'empty'));
}
