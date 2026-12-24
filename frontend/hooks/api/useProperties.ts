/**
 * Properties Hook with React Query
 * Fetches properties list from API with infinite scrolling
 */

import { useInfiniteQuery } from '@tanstack/react-query'
import { queryKeys, createQueryOptions } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface Property {
  token_id: number
  name: string
  location: string
  property_type: string
  status: string
  seller_wallet: string
  total_shares: number
  price_per_share: number
  images: string[]
  description: string
  created_at: string
  updated_at: string
  minted_shares?: number
  shares_sold?: number
  investor_count?: number
}

export interface PropertiesResponse {
  properties: Property[]
  total: number
  limit: number
  offset: number
}

interface UsePropertiesOptions {
  status?: string
  owner?: string
  propertyType?: string
  pageSize?: number
}

const DEFAULT_PAGE_SIZE = 18 // 18 properties per page (3 columns x 6 rows)

export function useProperties(options: UsePropertiesOptions = {}) {
  const { status, owner, propertyType, pageSize = DEFAULT_PAGE_SIZE } = options

  return useInfiniteQuery<PropertiesResponse>({
    queryKey: queryKeys.properties({ status, owner, propertyType }),
    queryFn: async ({ pageParam = 0 }) => {
      const page = typeof pageParam === 'number' ? pageParam : 0
      const params = new URLSearchParams()
      if (status) params.set('status', status)
      if (owner) params.set('owner', owner)
      if (propertyType) params.set('property_type', propertyType)
      
      const limit = pageSize
      const offset = page * pageSize
      params.set('limit', limit.toString())
      params.set('offset', offset.toString())

      logger.info('Fetching properties from API', { status, owner, propertyType, page, limit, offset })

      const response = await fetch(`/api/properties/list?${params.toString()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.error('Failed to fetch properties', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorText || 'Failed to fetch properties')
      }

      const data = await response.json()

      logger.info('Properties fetched', {
        page,
        count: data.properties?.length || 0,
        total: data.total,
      })

      return data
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
    staleTime: 1000 * 60 * 5, // 5 minutes - properties are relatively static
    gcTime: 1000 * 60 * 30, // 30 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: true,
  })
}

