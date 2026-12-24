import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "sonner";
import { FRACTIONAL_PALETTE } from "@/lib/themes";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

export const metadata: Metadata = {
  title: { default: "FractionalStay – Book Hotel Rooms by the Hour", template: "%s | FractionalStay" },
  description: "Book premium hotel rooms for 1–12 hours. Perfect for students, transit travellers, remote workers, and day-use guests.",
  keywords: ["hourly hotel", "day use hotel", "book room by hour", "transit hotel", "short stay hotel"],
  openGraph: {
    title: "FractionalStay – Book Hotel Rooms by the Hour",
    description: "Book premium hotel rooms for 1–12 hours.",
    type: "website",
    siteName: "FractionalStay",
  },
  twitter: { card: "summary_large_image" },
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <Providers>{children}</Providers>
        <Toaster
          position="top-right"
          theme="dark"
          toastOptions={{
            style: {
              background: FRACTIONAL_PALETTE.ink.primary,
              color: FRACTIONAL_PALETTE.ink.inverse,
              border: `1px solid ${FRACTIONAL_PALETTE.ink.hover}`,
              boxShadow: "0 12px 35px -5px rgba(28, 25, 23, 0.35)",
              borderRadius: "14px",
              padding: "14px 18px",
              fontSize: "13px",
              fontWeight: 600,
            },
          }}
        />
      </body>
    </html>
  );
}
