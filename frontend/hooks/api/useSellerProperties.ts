/**
 * Seller Properties Hook with React Query
 * Fetches properties owned by a specific seller wallet with infinite scrolling
 */

import { useInfiniteQuery } from '@tanstack/react-query'
import { logger } from '@/lib/logger'

export interface SellerProperty {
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
  images: string[]
  property_type: string
  total_shares: number
  price_per_share: string
  metadata_uri: string
  status: 'DRAFT' | 'ACTIVE' | 'SOLD' | 'DELISTED'
  listing_date: string
  created_at: string
  updated_at: string
  amenities?: string[]
}

export interface SellerPropertiesResponse {
  properties: SellerProperty[]
  total: number
}

const PAGE_SIZE = 18 // 18 properties per page (3 columns x 6 rows)

export function useSellerProperties(owner: string | undefined) {
  return useInfiniteQuery<SellerPropertiesResponse>({
    queryKey: ['seller', 'properties', owner || ''],
    queryFn: async ({ pageParam = 0 }) => {
      if (!owner) {
        throw new Error('Owner address is required')
      }

      const page = typeof pageParam === 'number' ? pageParam : 0
      const limit = PAGE_SIZE
      const offset = page * PAGE_SIZE

      logger.info('Fetching seller properties', { owner, page, limit, offset })

      const response = await fetch(
        `/api/properties/list?owner=${owner}&limit=${limit}&offset=${offset}`,
        {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        logger.error('Failed to fetch seller properties', {
          owner,
          status: response.status,
          error: errorText,
        })
        throw new Error(errorText || 'Failed to fetch properties')
      }

      const data = await response.json()

      logger.info('Seller properties fetched', {
        owner,
        page,
        count: data.properties?.length || 0,
        total: data.total || 0,
      })

      return {
        properties: data.properties || [],
        total: data.total || 0,
      }
    },
    getNextPageParam: (lastPage, allPages) => {
      const totalFetched = allPages.reduce((sum, page) => sum + page.properties.length, 0)
      const total = lastPage.total || 0
      
      // If we've fetched all properties, return undefined to stop pagination
      if (totalFetched >= total) {
        return undefined
      }
      
      // Return next page number
      return allPages.length
    },
    initialPageParam: 0,
    enabled: !!owner,
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 5, // 5 minutes
  })
}


