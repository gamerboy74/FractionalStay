/**
 * API Response Caching Utility
 * Caches GET responses to reduce database load and improve response times
 * Uses in-memory cache for development, can be extended to Redis for production
 */

import { logger } from './logger'

interface CacheEntry {
  data: unknown
  timestamp: number
  ttl: number
}

// In-memory cache (use Redis in production for distributed systems)
const cache = new Map<string, CacheEntry>()

// Cache TTL constants (in milliseconds)
export const CACHE_TTL = {
  STATIC: 60 * 1000, // 1 minute - properties, metadata
  DYNAMIC: 30 * 1000, // 30 seconds - listings, balances
  USER_SPECIFIC: 15 * 1000, // 15 seconds - portfolio, user data
} as const

/**
 * Generate cache key from route and parameters
 */
function getCacheKey(route: string, params?: Record<string, unknown>): string {
  const paramsHash = params
    ? JSON.stringify(
        Object.keys(params)
          .sort()
          .reduce((acc, key) => {
            acc[key] = params[key]
            return acc
          }, {} as Record<string, unknown>)
      )
    : ''
  return `api:${route}:${paramsHash}`
}

/**
 * Get cached response if available and not expired
 */
export function getCachedResponse<T = unknown>(
  route: string,
  params?: Record<string, unknown>
): T | null {
  const key = getCacheKey(route, params)
  const entry = cache.get(key)

  if (!entry) {
    return null
  }

  const now = Date.now()
  const age = now - entry.timestamp

  if (age > entry.ttl) {
    // Expired, remove from cache
    cache.delete(key)
    logger.debug('Cache miss (expired)', { route, age, ttl: entry.ttl })
    return null
  }

  logger.debug('Cache hit', { route, age, ttl: entry.ttl })
  return entry.data as T
}

/**
 * Set cached response
 */
export function setCachedResponse<T = unknown>(
  route: string,
  data: T,
  ttl: number = CACHE_TTL.DYNAMIC,
  params?: Record<string, unknown>
): void {
  const key = getCacheKey(route, params)
  cache.set(key, {
    data,
    timestamp: Date.now(),
    ttl,
  })

  logger.debug('Cache set', { route, ttl })
}

/**
 * Invalidate cache for a route (and optionally specific params)
 */
export function invalidateCache(
  route: string,
  params?: Record<string, unknown>
): void {
  if (params) {
    // Invalidate specific entry
    const key = getCacheKey(route, params)
    cache.delete(key)
    logger.debug('Cache invalidated (specific)', { route })
  } else {
    // Invalidate all entries for this route
    const prefix = `api:${route}:`
    for (const key of cache.keys()) {
      if (key.startsWith(prefix)) {
        cache.delete(key)
      }
    }
    logger.debug('Cache invalidated (all)', { route })
  }
}

/**
 * Clear all cache entries
 */
export function clearCache(): void {
  cache.clear()
  logger.debug('Cache cleared')
}

/**
 * Clean up expired cache entries
 */
export function cleanupCache(): void {
  const now = Date.now()
  let cleaned = 0

  for (const [key, entry] of cache.entries()) {
    if (now - entry.timestamp > entry.ttl) {
      cache.delete(key)
      cleaned++
    }
  }

  if (cleaned > 0) {
    logger.debug('Cache cleanup', { cleaned, remaining: cache.size })
  }
}

/**
 * Get cache statistics
 */
export function getCacheStats(): {
  size: number
  entries: Array<{ route: string; age: number; ttl: number }>
} {
  const now = Date.now()
  const entries: Array<{ route: string; age: number; ttl: number }> = []

  for (const [key, entry] of cache.entries()) {
    const route = key.split(':')[1] || 'unknown'
    entries.push({
      route,
      age: now - entry.timestamp,
      ttl: entry.ttl,
    })
  }

  return {
    size: cache.size,
    entries,
  }
}

// Cleanup expired entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupCache, 5 * 60 * 1000)
}


