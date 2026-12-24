/**
 * Portfolio Stats Hook with React Query
 * Fetches portfolio stats for a specific user and tokenId
 */

import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface PortfolioStats {
  shares_owned: number
  total_invested: number
}

export function usePortfolioStats(address: string | undefined, tokenId: number | undefined) {
  return useQuery<PortfolioStats>({
    queryKey: ['portfolio', 'stats', address || '', tokenId || 0],
    queryFn: async () => {
      if (!address || !tokenId) {
        throw new Error('Address and tokenId are required')
      }

      logger.info('Fetching portfolio stats', { address, tokenId })

      const response = await fetch(`/api/portfolio/${address}/${tokenId}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        // Return default stats if not found
        return {
          shares_owned: 0,
          total_invested: 0,
        }
      }

      const data = await response.json()

      logger.info('Portfolio stats fetched', {
        address,
        tokenId,
        shares_owned: data.shares_owned || 0,
      })

      return {
        shares_owned: data.shares_owned || 0,
        total_invested: parseFloat(data.total_invested || '0'),
      }
    },
    enabled: !!address && !!tokenId && tokenId > 0,
    staleTime: 1000 * 30, // 30 seconds - portfolio can change
    gcTime: 1000 * 60 * 5, // 5 minutes
  })
}

