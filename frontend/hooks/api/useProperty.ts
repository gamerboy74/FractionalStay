/**
 * Single Property Hook with React Query
 * Fetches a single property by tokenId
 */

import { useQuery } from '@tanstack/react-query'
import { queryKeys, createQueryOptions } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface PropertyData {
  id: string
  token_id: number
  seller_wallet: string
  name: string
  location: string
  address: string
  city: string
  state: string
  zipcode: string
  description: string
  property_type: string
  total_shares: number
  price_per_share: string
  images: string[]
  amenities: string[]
  metadata_uri: string
  status: string
  created_at: string
  updated_at: string
  metadata?: any
}

export interface PropertyResponse {
  property: PropertyData
}

export function usePropertyData(tokenId: number | undefined) {
  return useQuery<PropertyResponse>({
    queryKey: queryKeys.property(tokenId || 0),
    queryFn: async () => {
      if (!tokenId) {
        throw new Error('TokenId is required')
      }

      logger.info('Fetching property from API', { tokenId })

      const response = await fetch(`/api/property/${tokenId}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.error('Failed to fetch property', {
          tokenId,
          status: response.status,
          error: errorText,
        })
        throw new Error(errorText || 'Property not found')
      }

      const data = await response.json()

      logger.info('Property fetched', {
        tokenId,
        name: data.property?.name,
      })

      return data
    },
    enabled: !!tokenId && tokenId > 0,
    staleTime: 1000 * 60 * 5, // 5 minutes - property data is relatively static
    gcTime: 1000 * 60 * 30, // 30 minutes
  })
}

