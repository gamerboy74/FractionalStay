/**
 * Batch Total Claimed Hook
 * Fetches total claimed amounts for multiple token IDs using multicall
 */

import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { useAccount } from 'wagmi'
import { formatUnits } from 'viem'
import { CONTRACTS, REVENUE_SPLITTER_ABI } from '@/lib/contracts'
import { multicallRead } from '@/lib/multicall'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export function useBatchTotalClaimed(tokenIds: number[]) {
  const publicClient = usePublicClient()
  const { address } = useAccount()

  return useQuery<number>({
    queryKey: ['totalClaimed', address || '', ...tokenIds],
    queryFn: async () => {
      if (!publicClient || !address || tokenIds.length === 0) {
        return 0
      }

      logger.debug('Batch fetching total claimed with multicall', {
        count: tokenIds.length,
        tokenIds,
        address,
      })

      // Build multicall for all totalClaimed reads
      const calls = tokenIds.map((tokenId) => ({
        address: CONTRACTS.RevenueSplitter,
        abi: REVENUE_SPLITTER_ABI,
        functionName: 'totalClaimed' as const,
        args: [BigInt(tokenId), address as `0x${string}`],
      }))

      const results = await multicallRead(publicClient, calls)

      // Sum all claimed amounts
      const totalClaimed = results.reduce((sum, result, index) => {
        if (result.success && result.data) {
          const claimed = parseFloat(formatUnits(result.data as bigint, 6))
          return sum + claimed
        }
        logger.warn('Failed to fetch total claimed for token', {
          tokenId: tokenIds[index],
        })
        return sum
      }, 0)

      logger.info('Fetched total claimed rewards', {
        totalClaimed,
        portfolioLength: tokenIds.length,
      })

      return totalClaimed
    },
    enabled: !!publicClient && !!address && tokenIds.length > 0,
    staleTime: 1000 * 60 * 2, // 2 minutes
  })
}

