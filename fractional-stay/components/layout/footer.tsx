"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Phone, MessageSquare, Mail } from "lucide-react";

export function Footer() {
  const [cmsData, setCmsData] = useState<{
    tagline?: string;
    support?: {
      phone?: string;
      whatsapp?: string;
      email?: string;
      turnstileHotline?: string;
    };
    featuredHubs?: string[];
  }>({});

  useEffect(() => {
    fetch("/api/settings?type=platform")
      .then((res) => res.json())
      .then((data) => {
        if (data?.data) {
          setCmsData({
            tagline: data.data.footer?.tagline,
            support: data.data.support,
            featuredHubs: data.data.footer?.featuredHubs,
          });
        }
      })
      .catch(() => {});
  }, []);

  const phone = cmsData.support?.phone || "+91 98200 12345";
  const whatsapp = cmsData.support?.whatsapp || "+91 98200 12345";
  const email = cmsData.support?.email || "concierge@fractionalstay.com";
  const hotline = cmsData.support?.turnstileHotline || "1800-419-STAY";
  const hubs = cmsData.featuredHubs || [
    "Mumbai BKC Hub",
    "Delhi Aerocity T3",
    "Bengaluru Indiranagar",
    "Hyderabad HITEC City",
  ];
  const tagline =
    cmsData.tagline ||
    "India's premier hourly micro-stay platform. Reserve verified hotel suites, quiet work pods, and airport transit rooms for 1 to 12 hours. Pay strictly for your stay duration.";

  return (
    <footer className="border-t border-fs-border bg-fs-surface mt-14 sm:mt-20 lg:mt-24 pt-12 sm:pt-16 pb-10 sm:pb-12 px-4 sm:px-6 lg:px-8 text-fs-ink">
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 sm:gap-10 pb-10 sm:pb-12 border-b border-fs-border">
        <div className="col-span-1 sm:col-span-2 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-fs-primary flex items-center justify-center shadow-[0_2px_10px_rgba(232,54,99,0.28)]">
              <Clock size={16} className="text-white" />
            </div>
            <span className="font-black text-lg tracking-tight text-fs-ink">
              <span className="text-fs-primary">Fractional</span><span className="text-fs-ink font-bold">Stay</span>
            </span>
          </div>
          <p className="text-xs text-fs-muted leading-relaxed max-w-sm font-medium">
            {tagline}
          </p>

          <div className="space-y-1.5 pt-2 text-xs font-semibold text-fs-ink">
            <div className="flex items-center gap-2 text-xs font-bold text-fs-ink">
              <span className="w-2 h-2 rounded-full bg-fs-success inline-block" />
              <span>24/7 Contactless QR Turnstile Check-in Active</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-fs-muted text-[11px] pt-1">
              <a href={`tel:${phone}`} className="hover:text-fs-ink flex items-center gap-1">
                <Phone size={11} /> {phone}
              </a>
              <span className="text-fs-border">·</span>
              <a href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="hover:text-fs-ink flex items-center gap-1">
                <MessageSquare size={11} /> WhatsApp Support
              </a>
              <span className="text-fs-border">·</span>
              <a href={`mailto:${email}`} className="hover:text-fs-ink flex items-center gap-1">
                <Mail size={11} /> {email}
              </a>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-fs-ink mb-4">Spotlight Hubs</h4>
          <ul className="space-y-2.5 text-xs text-fs-muted font-medium">
            {hubs.map((hub) => (
              <li key={hub}>
                <Link href={`/search?q=${encodeURIComponent(hub)}`} className="hover:text-fs-ink transition-colors">
                  {hub}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-fs-ink mb-4">Hosting & Partners</h4>
          <ul className="space-y-2.5 text-xs text-fs-muted font-medium">
            <li><Link href="/register?role=hotel_owner" className="hover:text-fs-ink transition-colors">List Your Property</Link></li>
            <li><Link href="/#how-it-works" className="hover:text-fs-ink transition-colors">Daylight Monetization</Link></li>
            <li><Link href="/hotel/dashboard" className="hover:text-fs-ink transition-colors">Partner Dashboard</Link></li>
            <li><Link href="/standards" className="hover:text-fs-ink transition-colors">Turnstile QR Hardware</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-fs-ink mb-4">Support & Trust</h4>
          <ul className="space-y-2.5 text-xs text-fs-muted font-medium">
            <li><Link href="/support" className="hover:text-fs-ink transition-colors">24/7 Guest Concierge</Link></li>
            <li><span className="text-fs-muted font-normal">Gate Hotline: {hotline}</span></li>
            <li><Link href="/cancellation" className="hover:text-fs-ink transition-colors">1-Hour Free Cancellation</Link></li>
            <li><Link href="/safety" className="hover:text-fs-ink transition-colors">Safety & Sanitization</Link></li>
            <li><Link href="/privacy" className="hover:text-fs-ink transition-colors">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-fs-ink transition-colors">Terms of Service</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-fs-muted font-medium">
        <div>
          © {new Date().getFullYear()} FractionalStay Inc. All rights reserved.
        </div>
        <div className="flex items-center gap-6">
          <span className="text-fs-ink font-bold">English (IN)</span>
          <span className="text-fs-ink font-bold">₹ INR</span>
        </div>
      </div>
    </footer>
  );
}
