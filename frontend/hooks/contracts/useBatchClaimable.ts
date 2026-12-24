/**
 * Batch Claimable Amounts Hook
 * Fetches claimable amounts for multiple token IDs using multicall
 */

import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { useAccount } from 'wagmi'
import { formatUnits } from 'viem'
import { CONTRACTS, REVENUE_SPLITTER_ABI } from '@/lib/contracts'
import { batchReadClaimableAmounts } from '@/lib/multicall'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export function useBatchClaimable(tokenIds: number[]) {
  const publicClient = usePublicClient()
  const { address } = useAccount()

  return useQuery<{ tokenId: number; claimable: number }[]>({
    queryKey: queryKeys.claimables(tokenIds, address || ''),
    queryFn: async () => {
      if (!publicClient || !address || tokenIds.length === 0) {
        throw new Error('Public client, address, and tokenIds are required')
      }

      logger.debug('Batch fetching claimable amounts with multicall', {
        count: tokenIds.length,
        tokenIds,
        address,
      })

      const results = await batchReadClaimableAmounts(
        publicClient,
        CONTRACTS.RevenueSplitter,
        REVENUE_SPLITTER_ABI,
        address as `0x${string}`,
        tokenIds
      )

      return tokenIds.map((tokenId, index) => {
        const result = results[index]
        const claimable = result.success && result.data
          ? parseFloat(formatUnits(result.data as bigint, 6))
          : 0

        return {
          tokenId,
          claimable,
        }
      })
    },
    enabled: !!publicClient && !!address && tokenIds.length > 0,
    staleTime: 1000 * 60 * 2, // 2 minutes
  })
}

