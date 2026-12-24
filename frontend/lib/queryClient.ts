/**
 * TanStack Query (React Query) Configuration
 * Provides caching, deduplication, and prefetching for data fetching
 * 
 * Tiered Cache Strategy:
 * - Static data (properties, metadata): 5 min stale, 30 min gc
 * - Dynamic data (balances, claimable): 30 sec stale, 5 min gc
 * - User-specific (portfolio): 1 min stale, 10 min gc
 */

import { QueryClient, QueryOptions } from '@tanstack/react-query'

// Cache time constants (in milliseconds)
export const CACHE_TIMES = {
  STATIC: {
    staleTime: 1000 * 60 * 5, // 5 minutes - properties, metadata don't change often
    gcTime: 1000 * 60 * 30, // 30 minutes
  },
  DYNAMIC: {
    staleTime: 1000 * 30, // 30 seconds - balances, claimable change frequently
    gcTime: 1000 * 60 * 5, // 5 minutes
  },
  USER_SPECIFIC: {
    staleTime: 1000 * 60, // 1 minute - portfolio data
    gcTime: 1000 * 60 * 10, // 10 minutes
  },
} as const

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Default: Dynamic data settings (most common)
      staleTime: CACHE_TIMES.DYNAMIC.staleTime,
      gcTime: CACHE_TIMES.DYNAMIC.gcTime,
      
      // Retry configuration
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      
      // Refetch configuration
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      refetchOnMount: false,
      
      // Network mode
      networkMode: 'online',
    },
    mutations: {
      retry: 1,
      networkMode: 'online',
    },
  },
})

/**
 * Helper to create query options with tiered caching
 * @deprecated Use inline options instead - this function has type compatibility issues
 */
export function createQueryOptions<TData = unknown>(
  tier: keyof typeof CACHE_TIMES,
  options?: Record<string, any>
): Record<string, any> {
  const cacheConfig = CACHE_TIMES[tier]
  return {
    staleTime: cacheConfig.staleTime,
    gcTime: cacheConfig.gcTime,
    ...options,
  }
}

/**
 * Query keys factory for consistent cache keys
 * Structure: ['resource', 'action', ...params]
 * Enables partial key matching for cache invalidation
 */
export const queryKeys = {
  // Property queries (static data)
  property: (tokenId: number) => ['property', 'detail', tokenId] as const,
  properties: (filters?: { status?: string; owner?: string; propertyType?: string; limit?: number; offset?: number }) => 
    ['property', 'list', filters] as const,
  propertyMetadata: (tokenId: number) => ['property', 'metadata', tokenId] as const,
  propertyBlockchain: (tokenId: number, address?: string) => 
    ['property', 'blockchain', tokenId, address] as const,
  
  // Portfolio queries (user-specific)
  portfolio: (address: string) => ['portfolio', 'detail', address] as const,
  portfolioStats: (address: string, tokenId?: number) => 
    ['portfolio', 'stats', address, tokenId] as const,
  userBalances: (address: string, tokenIds: number[]) => 
    ['portfolio', 'balances', address, ...tokenIds] as const,
  
  // Rewards queries (dynamic data)
  claimable: (tokenId: number, address: string) => 
    ['rewards', 'claimable', tokenId, address] as const,
  claimables: (tokenIds: number[], address: string) => 
    ['rewards', 'claimables', address, ...tokenIds] as const,
  totalClaimed: (tokenIds: number[], address: string) => 
    ['rewards', 'totalClaimed', address, ...tokenIds] as const,
  
  // Marketplace queries (dynamic data)
  listings: (filters?: { tokenId?: number; seller?: string; active?: boolean }) => 
    ['marketplace', 'listings', filters] as const,
  listing: (listingId: number) => ['marketplace', 'listing', listingId] as const,
  
  // User queries (user-specific)
  userRole: (address: string) => ['user', 'role', address] as const,
  kycStatus: (address: string) => ['user', 'kyc', address] as const,
  userProfile: (address: string) => ['user', 'profile', address] as const,
  userInfo: (address: string) => ['user', 'info', address] as const,
  
  // Admin queries
  adminStats: (filters?: { timeRange?: string; startDate?: string; endDate?: string }) => 
    ['admin', 'stats', filters] as const,
  adminAnalytics: (filters?: { timeRange?: string; startDate?: string; endDate?: string }) => 
    ['admin', 'analytics', filters] as const,
  adminUsers: () => ['admin', 'users'] as const,
  adminKYC: () => ['admin', 'kyc'] as const,
  adminProperties: () => ['admin', 'properties'] as const,
  
  // Explorer queries (static data)
  explorer: (wallet: string) => ['explorer', 'detail', wallet] as const,
} as const
