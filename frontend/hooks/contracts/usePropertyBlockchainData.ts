/**
 * Property Blockchain Data Hook
 * Batches totalSupply and balanceOf calls into a single multicall
 */

import { useQuery } from '@tanstack/react-query'
import { usePublicClient, useAccount } from 'wagmi'
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from '@/lib/contracts'
import { multicallRead } from '@/lib/multicall'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface PropertyBlockchainData {
  totalSupply: bigint | null
  userBalance: bigint | null
  isLoading: boolean
  error: Error | null
}

/**
 * Fetch property blockchain data (totalSupply + balanceOf) in a single multicall
 */
export function usePropertyBlockchainData(tokenId: number): PropertyBlockchainData {
  const publicClient = usePublicClient()
  const { address } = useAccount()

  const { data, isLoading, error } = useQuery({
    queryKey: ['propertyBlockchain', tokenId, address || ''],
    queryFn: async () => {
      if (!publicClient) {
        throw new Error('Public client not available')
      }

      logger.debug('Fetching property blockchain data with multicall', {
        tokenId,
        address,
      })

      // Build calls array - always include totalSupply, conditionally include balanceOf
      const calls: Array<{
        address: `0x${string}`
        abi: typeof PROPERTY_SHARE_1155_ABI
        functionName: 'totalSupply' | 'balanceOf'
        args: readonly unknown[]
      }> = [
        {
          address: CONTRACTS.PropertyShare1155,
          abi: PROPERTY_SHARE_1155_ABI,
          functionName: 'totalSupply' as const,
          args: [BigInt(tokenId)],
        },
      ]

      if (address) {
        calls.push({
          address: CONTRACTS.PropertyShare1155,
          abi: PROPERTY_SHARE_1155_ABI,
          functionName: 'balanceOf' as const,
          args: [address as `0x${string}`, BigInt(tokenId)],
        })
      }

      const results = await multicallRead(publicClient, calls)

      const result = {
        totalSupply: results[0].success ? (results[0].data as bigint) : null,
        userBalance: address && results[1]?.success ? (results[1].data as bigint) : null,
      }

      logger.debug('Property blockchain data fetched', {
        tokenId,
        address,
        totalSupply: result.totalSupply?.toString(),
        userBalance: result.userBalance?.toString(),
      })

      return result
    },
    enabled: !!publicClient && tokenId >= 0,
    staleTime: 1000 * 30, // 30 seconds - blockchain data changes frequently
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchInterval: false, // Don't auto-refetch on interval
  })

  return {
    totalSupply: data?.totalSupply || null,
    userBalance: data?.userBalance || null,
    isLoading,
    error: error as Error | null,
  }
}


