/**
 * API Utility Functions
 * Standardized utilities for API route handlers
 */

/**
 * Get headers for no-cache responses
 * Use for dynamic data that should never be cached
 */
export function getNoCacheHeaders(): Record<string, string> {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    "Pragma": "no-cache",
    "Expires": "0",
    "Surrogate-Control": "no-store",
    "X-Accel-Expires": "0",
    "X-Cache-Control": "no-store",
  };
}

/**
 * Get headers for cacheable responses
 * @param ttl Time to live in seconds
 */
export function getCacheHeaders(ttl: number): Record<string, string> {
  return {
    "Cache-Control": `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}`,
    "CDN-Cache-Control": `public, s-maxage=${ttl}`,
    "Vercel-CDN-Cache-Control": `public, s-maxage=${ttl}`,
  };
}

/**
 * Common route segment config for dynamic routes
 * Use this for routes that need fresh data on every request
 */
export const DYNAMIC_ROUTE_CONFIG = {
  dynamic: "force-dynamic" as const,
  revalidate: 0,
  fetchCache: "force-no-store" as const,
};

/**
 * Common route segment config for semi-static routes
 * Use this for routes that can be cached but need periodic updates
 */
export const REVALIDATE_ROUTE_CONFIG = (seconds: number = 60) => ({
  dynamic: "force-dynamic" as const,
  revalidate: seconds,
  fetchCache: "default-no-store" as const,
});

/**
 * Cache tiers for different data freshness needs
 */
export const CACHE_TIERS = {
  STATIC: getCacheHeaders(3600), // 1 hour - rarely changes
  SEMI_STATIC: getCacheHeaders(300), // 5 minutes - changes occasionally
  DYNAMIC: getCacheHeaders(30), // 30 seconds - changes frequently
  REALTIME: getNoCacheHeaders(), // No cache - always fresh
} as const;

