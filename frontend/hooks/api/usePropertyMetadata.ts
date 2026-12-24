/**
 * Hook for fetching property metadata with caching
 * Uses optimized metadata fetching utilities
 */

import { useQuery } from '@tanstack/react-query'
import { fetchMetadataFromIPFS } from '@/lib/image-utils-optimized'
import { logger } from '@/lib/logger'

export interface PropertyMetadata {
  images?: string[]
  name?: string
  description?: string
  location?: string
  property_type?: string
  amenities?: string[]
  [key: string]: any
}

/**
 * Hook to fetch property metadata from IPFS with caching
 */
export function usePropertyMetadata(metadataUri: string | null | undefined) {
  return useQuery<PropertyMetadata | null>({
    queryKey: ['property-metadata', metadataUri],
    queryFn: async () => {
      if (!metadataUri) {
        return null
      }

      try {
        logger.debug('Fetching property metadata', { metadataUri })
        const metadata = await fetchMetadataFromIPFS(metadataUri, {
          timeout: 10000,
          useCache: true,
        })
        return metadata as PropertyMetadata | null
      } catch (error) {
        logger.warn('Failed to fetch property metadata', {
          metadataUri,
          error: error instanceof Error ? error.message : String(error),
        })
        return null
      }
    },
    enabled: !!metadataUri,
    staleTime: 1000 * 60 * 10, // 10 minutes - matches cache TTL
    gcTime: 1000 * 60 * 30, // 30 minutes
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 4000),
  })
}

