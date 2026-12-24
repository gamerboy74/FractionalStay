/**
 * Explorer Hook with React Query
 * Fetches explorer data for a wallet address
 */

import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface ExplorerData {
  verified: boolean
  wallet: string
  proof?: {
    hash: string
    txHash: string | null
    provider: string
    verifiedAt: string | null
    onChain: {
      proofHash: string
      timestamp: number
      provider: string
      submittedBy: string
    } | null
  }
  sbt?: {
    tokenId: number | null
    metadataCID: string | null
    onChain: {
      tokenId: number
      owner: string
      metadataURI: string
    } | null
  }
  user?: {
    name: string
    email: string
    role: string
  }
  message?: string
}

export function useExplorer(wallet: string | undefined) {
  return useQuery<ExplorerData>({
    queryKey: ['explorer', wallet || ''],
    queryFn: async () => {
      if (!wallet) {
        throw new Error('Wallet address is required')
      }

      logger.info('Fetching explorer data', { wallet })

      const response = await fetch(`/api/explorer/${wallet}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        const error = result.error || 'Failed to fetch explorer data'
        logger.error('Failed to fetch explorer data', {
          wallet,
          status: response.status,
          error,
        })
        throw new Error(error)
      }

      const result = await response.json()

      logger.info('Explorer data loaded', {
        wallet,
        verified: result.verified,
      })

      return result
    },
    enabled: !!wallet,
    staleTime: 1000 * 60 * 5, // 5 minutes - explorer data changes infrequently
    gcTime: 1000 * 60 * 10, // 10 minutes
  })
}

