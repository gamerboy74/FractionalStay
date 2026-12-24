/**
 * Admin Analytics Hook with React Query
 * Fetches analytics data for admin panel with time range filtering
 */

import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { logger } from '@/lib/logger'
import { getAuthHeaders, useAuthState } from '@/lib/client-auth'
import { TimeRange } from '@/lib/analytics-utils'

export interface AnalyticsSummary {
  totalRevenue: string
  revenueThisPeriod: string
  platformFees: string
  marketplaceFees: string
  netRevenue: string
  newUsersThisPeriod: number
  activeProperties: number
  totalTransactions: number
  avgTransactionValue: string
}

export interface RevenueDataPoint {
  date: string
  total: number
  platformFees: number
  marketplaceFees: number
  net: number
}

export interface ContractInfo {
  contracts: {
    PropertyShare1155?: {
      address: string
      owner?: string
    }
    RevenueSplitter?: {
      address: string
      owner?: string
      platformFeeBps?: number | null
      platformFeePercent?: string | null
      feeRecipient?: string
    }
    Marketplace?: {
      address: string
      owner?: string
      marketplaceFeeBps?: number
      marketplaceFeePercent?: string
      feeRecipient?: string
    }
    USDC?: {
      address: string
    }
    Governance?: {
      address: string
    }
    UserRegistry?: {
      address: string
    }
  }
}

export interface UserGrowthDataPoint {
  date: string
  newUsers: number
  cumulative: number
}

export interface PropertyPerformanceDataPoint {
  tokenId: number
  propertyName: string
  totalInvested: number
  sharesOwned: number
}

export interface TransactionVolumeDataPoint {
  date: string
  PURCHASE?: { count: number; value: number }
  TRANSFER?: { count: number; value: number }
  CLAIM?: { count: number; value: number }
  RENT_DEPOSIT?: { count: number; value: number }
  MINT?: { count: number; value: number }
}

export interface AdminAnalyticsResponse {
  summary: AnalyticsSummary
  contractInfo?: ContractInfo
  revenue: RevenueDataPoint[]
  userGrowth: UserGrowthDataPoint[]
  propertyPerformance: PropertyPerformanceDataPoint[]
  transactionVolume: TransactionVolumeDataPoint[]
}

export function useAdminAnalytics(
  timeRange: TimeRange | string = '30d',
  startDate?: string,
  endDate?: string
) {
  const { address } = useAccount()
  const isAuth = useAuthState(address)

  return useQuery<AdminAnalyticsResponse>({
    queryKey: ['admin', 'analytics', address, timeRange, startDate, endDate],
    queryFn: async () => {
      logger.info('Fetching admin analytics', { address, isAuth, timeRange })

      const authHeaders = getAuthHeaders(address)
      
      logger.debug('Auth headers check', {
        hasWalletAddress: !!authHeaders['x-wallet-address'],
        hasSignature: !!authHeaders['x-signature'],
        hasMessage: !!authHeaders['x-message'],
        address,
      })

      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        logger.warn('No authentication headers available for admin analytics request', {
          address,
          headers: Object.keys(authHeaders),
        })
        throw new Error('Authentication required. Please connect your wallet and sign the message.')
      }

      // Build query string
      const params = new URLSearchParams()
      params.append('timeRange', timeRange)
      if (startDate) params.append('startDate', startDate)
      if (endDate) params.append('endDate', endDate)

      logger.info('Sending authenticated analytics request', {
        address,
        hasHeaders: true,
        timeRange,
      })

      const response = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          ...authHeaders,
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = errorText || 'Failed to fetch analytics'
        
        if (response.status === 429) {
          try {
            const errorData = JSON.parse(errorText)
            const retryAfter = errorData.retryAfter || 60
            errorMessage = `Rate limit exceeded. Please wait ${retryAfter} seconds before trying again.`
          } catch {
            errorMessage = 'Rate limit exceeded. Please wait before trying again.'
          }
        }
        
        logger.error('Failed to fetch admin analytics', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorMessage)
      }

      const data = await response.json()

      logger.info('Admin analytics fetched', {
        revenuePoints: data.revenue?.length || 0,
        userGrowthPoints: data.userGrowth?.length || 0,
        propertyCount: data.propertyPerformance?.length || 0,
      })

      return {
        summary: data.summary || {
          totalRevenue: '0',
          revenueThisPeriod: '0',
          platformFees: '0',
          marketplaceFees: '0',
          netRevenue: '0',
          newUsersThisPeriod: 0,
          activeProperties: 0,
          totalTransactions: 0,
          avgTransactionValue: '0',
        },
        contractInfo: data.contractInfo,
        revenue: data.revenue || [],
        userGrowth: data.userGrowth || [],
        propertyPerformance: data.propertyPerformance || [],
        transactionVolume: data.transactionVolume || [],
      }
    },
    enabled: !!address && isAuth,
    staleTime: 1000 * 60, // 1 minute
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    retry: (failureCount, error: any) => {
      if (error?.message?.includes('Rate limit')) {
        return false
      }
      return failureCount < 2
    },
    retryDelay: (attemptIndex) => {
      return Math.min(1000 * 2 ** attemptIndex, 4000)
    },
  })
}

