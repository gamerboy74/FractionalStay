"use client";

import { ErrorBoundary } from "./ErrorBoundary";

/**
 * Client-side ErrorBoundary wrapper for server components
 * Use this in layout.tsx to wrap server components
 */
export function ErrorBoundaryWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ErrorBoundary>{children}</ErrorBoundary>;
}
