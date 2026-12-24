/**
 * Portfolio Hook with React Query
 * Fetches user portfolio from API with automatic caching and deduplication
 */

import { useQuery } from '@tanstack/react-query'
import { queryKeys, createQueryOptions } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface PortfolioItem {
  token_id: number
  shares: number
  total_invested: string
  current_value: string
  property?: {
    name?: string
    location?: string
    images?: string[]
    price_per_share?: string
  }
}

export interface PortfolioData {
  portfolio: PortfolioItem[]
  summary: {
    total_properties: number
    total_invested: string
    current_value: string
    profit_loss: string
    profit_loss_percentage: string
  }
}

export function usePortfolio(address: string | undefined) {
  return useQuery<PortfolioData>({
    queryKey: queryKeys.portfolio(address || ''),
    queryFn: async () => {
      if (!address) {
        throw new Error('Address is required')
      }

      logger.info('Fetching portfolio from database', { address })
      
      const response = await fetch(`/api/users/${address}/portfolio`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      })

      logger.info('Portfolio API response status', {
        status: response.status,
        ok: response.ok,
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.warn('Portfolio not found', {
          address,
          status: response.status,
          error: errorText,
        })
        
        // Return empty portfolio instead of throwing
        return {
          portfolio: [],
          summary: {
            total_properties: 0,
            total_invested: '0',
            current_value: '0',
            profit_loss: '0',
            profit_loss_percentage: '0',
          },
        }
      }

      const data = await response.json()

      logger.info('Portfolio data received', {
        portfolioLength: data.portfolio?.length,
        summary: data.summary,
        firstProperty: data.portfolio?.[0],
      })

      return data
    },
    enabled: !!address,
    staleTime: 1000 * 60, // 1 minute - user-specific data
    gcTime: 1000 * 60 * 10, // 10 minutes
  })
}

