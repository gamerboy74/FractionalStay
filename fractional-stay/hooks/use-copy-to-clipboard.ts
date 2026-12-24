"use client";

import { useState, useCallback } from "react";

interface UseCopyToClipboardResult {
  copied: boolean;
  copy: (text: string) => Promise<boolean>;
  reset: () => void;
}

/**
 * Hook to copy text to clipboard with auto-resetting status
 */
export function useCopyToClipboard(resetDelayMs: number = 2000): UseCopyToClipboardResult {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(
    async (text: string) => {
      if (!navigator?.clipboard) {
        console.warn("[useCopyToClipboard] Clipboard API not available");
        return false;
      }

      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), resetDelayMs);
        return true;
      } catch (error) {
        console.warn("[useCopyToClipboard] Copy failed:", error);
        setCopied(false);
        return false;
      }
    },
    [resetDelayMs]
  );

  const reset = useCallback(() => setCopied(false), []);

  return { copied, copy, reset };
}
