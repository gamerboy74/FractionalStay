/**
 * Admin Stats Hook with React Query
 * Fetches dashboard statistics for admin panel
 */

import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { logger } from '@/lib/logger'
import { getAuthHeaders, useAuthState } from '@/lib/client-auth'

export interface AdminStats {
  totalUsers: number
  totalProperties: number
  pendingKYC: number
  approvedKYC: number
  activeListings: number
  totalInvestment: string
}

export interface Activity {
  icon: string
  title: string
  description: string
  time: string
  type: 'USER_REGISTRATION' | 'PROPERTY_CREATED' | 'KYC_SUBMITTED' | 'KYC_APPROVED' | 'KYC_REJECTED' | 'TRANSACTION' | 'MARKETPLACE_LISTING' | 'RENT_DEPOSIT' | 'PROPERTY_STATUS_CHANGE'
  link?: string
  metadata?: Record<string, any>
  timestamp: string
}

export interface AdminStatsResponse {
  stats: AdminStats
  recentActivity: Activity[]
  pagination?: {
    hasMore: boolean
    nextCursor: string | null
    limit: number
    total: number
  }
}

export interface UseAdminStatsOptions {
  activityLimit?: number
  activityCursor?: string | null
}

export function useAdminStats(options: UseAdminStatsOptions = {}) {
  const { address } = useAccount()
  const isAuth = useAuthState(address) // Reactive authentication state
  const { activityLimit = 20, activityCursor = null } = options

  return useQuery<AdminStatsResponse>({
    queryKey: ['admin', 'stats', address, activityLimit, activityCursor], // Include pagination in key
    queryFn: async () => {
      logger.info('Fetching admin stats', { address, isAuth })

      // Get authentication headers
      const authHeaders = getAuthHeaders(address)
      
      logger.debug('Auth headers check', {
        hasWalletAddress: !!authHeaders['x-wallet-address'],
        hasSignature: !!authHeaders['x-signature'],
        hasMessage: !!authHeaders['x-message'],
        address,
      })

      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        logger.warn('No authentication headers available for admin stats request', {
          address,
          headers: Object.keys(authHeaders),
        })
        throw new Error('Authentication required. Please connect your wallet and sign the message.')
      }

      logger.info('Sending authenticated request', {
        address,
        hasHeaders: true,
      })

      // Build query string with pagination
      const params = new URLSearchParams()
      params.append('activityLimit', activityLimit.toString())
      if (activityCursor) {
        params.append('activityCursor', activityCursor)
      }

      const response = await fetch(`/api/admin/stats?${params.toString()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          ...authHeaders,
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = errorText || 'Failed to fetch stats'
        
        // Handle rate limit errors specially
        if (response.status === 429) {
          try {
            const errorData = JSON.parse(errorText)
            const retryAfter = errorData.retryAfter || 60
            errorMessage = `Rate limit exceeded. Please wait ${retryAfter} seconds before trying again.`
          } catch {
            errorMessage = 'Rate limit exceeded. Please wait before trying again.'
          }
        }
        
        logger.error('Failed to fetch admin stats', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorMessage)
      }

      const data = await response.json()

      logger.info('Admin stats fetched', {
        totalUsers: data.stats?.totalUsers || 0,
        pendingKYC: data.stats?.pendingKYC || 0,
        activeListings: data.stats?.activeListings || 0,
      })

      return {
        stats: data.stats || {
          totalUsers: 0,
          totalProperties: 0,
          pendingKYC: 0,
          approvedKYC: 0,
          activeListings: 0,
          totalInvestment: '0',
        },
        recentActivity: data.recentActivity || [],
        pagination: data.pagination || {
          hasMore: false,
          nextCursor: null,
          limit: activityLimit,
          total: data.recentActivity?.length || 0,
        },
      }
    },
    enabled: !!address && isAuth, // Only fetch when wallet is connected and authenticated (reactive)
    staleTime: 1000 * 30, // 30 seconds - admin stats can change frequently
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    refetchOnMount: true, // Refetch when component mounts (tab switch)
    retry: (failureCount, error: any) => {
      // Don't retry on rate limit errors
      if (error?.message?.includes('Rate limit')) {
        return false
      }
      // Retry up to 2 times for other errors
      return failureCount < 2
    },
    retryDelay: (attemptIndex) => {
      // Exponential backoff: 1s, 2s, 4s
      return Math.min(1000 * 2 ** attemptIndex, 4000)
    },
  })
}

