"use client";

import { useEffect, useState } from "react";

/**
 * Debounce a rapidly changing value (e.g. search input, price slider)
 * 
 * @param value The raw value to debounce
 * @param delayMs Wait time in milliseconds before updating debounced value
 */
export function useDebounce<T>(value: T, delayMs: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
