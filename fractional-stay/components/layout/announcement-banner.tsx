"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, X } from "lucide-react";

export function AnnouncementBanner() {
  const [banner, setBanner] = useState<{
    enabled: boolean;
    text: string;
    linkText: string;
    linkUrl: string;
  } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetch("/api/settings?type=platform")
      .then((res) => res.json())
      .then((data) => {
        if (data?.data?.announcement && data.data.announcement.enabled) {
          setBanner(data.data.announcement);
        }
      })
      .catch(() => {});
  }, []);

  if (!banner || !banner.enabled || dismissed) return null;

  return (
    <div className="bg-fs-ink text-white text-xs py-2 px-3 sm:px-4 relative z-50 flex items-center justify-center border-b border-fs-ink-hover">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 w-full min-w-0">
        <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 text-center text-[11px] sm:text-xs font-medium">
          <Sparkles size={13} className="text-fs-primary flex-shrink-0" />
          <span className="truncate">{banner.text}</span>
          {banner.linkText && banner.linkUrl && (
            <Link
              href={banner.linkUrl}
              className="inline-flex items-center gap-1 font-bold underline underline-offset-2 hover:text-neutral-300 ml-0.5 sm:ml-1 flex-shrink-0 whitespace-nowrap"
            >
              <span>{banner.linkText}</span>
              <ArrowRight size={11} />
            </Link>
          )}
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-neutral-400 hover:text-white p-1 rounded transition-colors flex-shrink-0 cursor-pointer"
          aria-label="Dismiss banner"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
