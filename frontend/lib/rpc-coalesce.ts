/**
 * RPC Request Coalescing Utility
 * Deduplicates identical contract reads within a time window to reduce RPC calls
 * Caches results for a short period to prevent duplicate requests
 */

import { PublicClient, Address, Abi, encodeFunctionData } from 'viem'
import { logger } from './logger'

interface CachedCall {
  data: unknown
  timestamp: number
  promise?: Promise<unknown>
}

interface CallKey {
  address: Address
  functionName: string
  args: readonly unknown[]
  abi: Abi
}

// Cache for contract read results (TTL: 2 seconds)
const cache = new Map<string, CachedCall>()
const CACHE_TTL = 2000 // 2 seconds
const COALESCE_WINDOW = 50 // 50ms window for request coalescing

// Pending requests map for coalescing
const pendingRequests = new Map<string, Promise<unknown>>()

/**
 * Generate cache key from call parameters
 */
function getCacheKey(call: CallKey): string {
  const argsHash = JSON.stringify(call.args)
  return `${call.address}:${call.functionName}:${argsHash}`
}

/**
 * Clean up expired cache entries
 */
function cleanupCache(): void {
  const now = Date.now()
  for (const [key, entry] of cache.entries()) {
    if (now - entry.timestamp > CACHE_TTL) {
      cache.delete(key)
    }
  }
}

// Cleanup cache every 5 seconds
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupCache, 5000)
}

/**
 * Execute a contract read with coalescing and caching
 * @param client - Viem public client
 * @param call - Contract call parameters
 * @returns Cached or fresh result
 */
export async function coalescedRead<T = unknown>(
  client: PublicClient,
  call: {
    address: Address
    abi: Abi
    functionName: string
    args?: readonly unknown[]
  }
): Promise<T> {
  const cacheKey = getCacheKey(call as CallKey)
  const now = Date.now()

  // Check cache first
  const cached = cache.get(cacheKey)
  if (cached && now - cached.timestamp < CACHE_TTL) {
    logger.debug('RPC call cache hit', {
      address: call.address,
      functionName: call.functionName,
    })
    return cached.data as T
  }

  // Check if there's a pending request for the same call
  const pending = pendingRequests.get(cacheKey)
  if (pending) {
    logger.debug('RPC call coalesced with pending request', {
      address: call.address,
      functionName: call.functionName,
    })
    return pending as Promise<T>
  }

  // Create new request
  const requestPromise = (async () => {
    try {
      const result = await client.readContract({
        address: call.address,
        abi: call.abi,
        functionName: call.functionName,
        args: call.args,
      })

      // Cache the result
      cache.set(cacheKey, {
        data: result,
        timestamp: now,
      })

      return result as T
    } finally {
      // Remove from pending requests after a short delay
      // This allows other requests to coalesce within the window
      setTimeout(() => {
        pendingRequests.delete(cacheKey)
      }, COALESCE_WINDOW)
    }
  })()

  // Store pending request
  pendingRequests.set(cacheKey, requestPromise)

  return requestPromise
}

/**
 * Batch multiple contract reads with coalescing
 * Deduplicates identical calls and uses cache when available
 */
export async function coalescedBatchRead<T extends readonly CallKey[]>(
  client: PublicClient,
  calls: T
): Promise<unknown[]> {
  // Deduplicate calls by cache key
  const uniqueCalls = new Map<string, { call: CallKey; index: number }>()
  const callIndices: number[] = []

  calls.forEach((call, index) => {
    const key = getCacheKey(call)
    if (!uniqueCalls.has(key)) {
      uniqueCalls.set(key, { call, index })
    }
    callIndices.push(uniqueCalls.get(key)!.index)
  })

  // Execute unique calls in parallel
  const uniqueCallArray = Array.from(uniqueCalls.values())
  const results = await Promise.all(
    uniqueCallArray.map(({ call }) =>
      coalescedRead(client, {
        address: call.address,
        abi: call.abi,
        functionName: call.functionName,
        args: call.args,
      })
    )
  )

  // Map results back to original call order
  return callIndices.map((index) => results[index])
}

/**
 * Clear the cache (useful for testing or manual invalidation)
 */
export function clearCoalesceCache(): void {
  cache.clear()
  pendingRequests.clear()
  logger.debug('RPC coalesce cache cleared')
}

/**
 * Get cache statistics (for monitoring)
 */
export function getCacheStats(): {
  cacheSize: number
  pendingRequests: number
} {
  return {
    cacheSize: cache.size,
    pendingRequests: pendingRequests.size,
  }
}


