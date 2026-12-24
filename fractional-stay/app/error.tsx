"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 text-center bg-white text-fs-ink">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-fs-danger mb-4">
        <AlertCircle size={24} />
      </div>
      <h2 className="text-xl font-black mb-2">Something went wrong</h2>
      <p className="text-xs text-fs-muted max-w-md mb-6">
        An unexpected error occurred while loading this page. You can retry or return home.
      </p>
      <div className="flex flex-wrap justify-center items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-fs-ink text-white text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={13} /> Try Again
        </button>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-full border border-fs-border text-xs font-bold text-fs-ink hover:bg-fs-surface"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
