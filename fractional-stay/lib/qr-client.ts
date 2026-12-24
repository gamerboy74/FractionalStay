/**
 * Client-safe QR payload generator (no crypto module).
 * The actual HMAC signing happens on the server in lib/qr.ts.
 * This just formats a display string for the QR code SVG.
 */
export function generateQRPayload(bookingId: string, checkInAt: string): string {
  // The actual signed payload is retrieved from the API; for display we embed bookingId + ts
  const ts = Math.floor(new Date(checkInAt).getTime() / 1000);
  return `fs:${bookingId}:${ts}`;
}
