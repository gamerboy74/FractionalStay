import { createHmac, timingSafeEqual } from "crypto";
import QRCode from "qrcode";
import { FRACTIONAL_PALETTE } from "./themes";

const SECRET = process.env.QR_HMAC_SECRET!;

/** Generate a tamper-proof QR payload */
export function generateQRPayload(bookingId: string, checkInAt: string): string {
  const ts = Math.floor(new Date(checkInAt).getTime() / 1000);
  const raw = `${bookingId}:${ts}`;
  const sig = createHmac("sha256", SECRET).update(raw).digest("hex");
  return `${raw}:${sig}`;
}

/** Verify a QR payload — returns bookingId or null if invalid/expired */
export function verifyQRPayload(payload: string): string | null {
  const parts = payload.split(":");
  if (parts.length !== 3) return null;
  const [bookingId, tsStr, sig] = parts;
  const ts = parseInt(tsStr, 10);
  if (isNaN(ts)) return null;

  const raw = `${bookingId}:${ts}`;
  const expectedSig = createHmac("sha256", SECRET).update(raw).digest("hex");

  try {
    const sigBuf = Buffer.from(sig, "hex");
    const expectedBuf = Buffer.from(expectedSig, "hex");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expectedBuf)) return null;
  } catch {
    return null;
  }

  // Valid window: 15 min before check-in to 30 min after
  const now = Math.floor(Date.now() / 1000);
  if (now < ts - 900 || now > ts + 1800) return null;

  return bookingId;
}

/** Generate a QR code as a base64 data URL */
export async function generateQRDataURL(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 256,
    margin: 2,
    color: { dark: FRACTIONAL_PALETTE.ink.primary, light: FRACTIONAL_PALETTE.surface.canvas },
  });
}
