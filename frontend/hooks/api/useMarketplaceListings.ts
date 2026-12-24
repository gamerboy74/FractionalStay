/**
 * Marketplace Listings Hook with React Query
 * Fetches active marketplace listings with infinite scrolling
 */

import { useInfiniteQuery } from '@tanstack/react-query'
import { queryKeys, createQueryOptions } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface MarketplaceListing {
  id: number
  listingId: number
  sellerWallet: string
  tokenId: number
  propertyName: string
  sharesAmount: number
  pricePerShare: number
  totalPrice: number
  status: string
  createdAt: string
  property: {
    name: string
    location: string
    images: string[]
    propertyType: string
  }
}

export interface MarketplaceListingsResponse {
  success: boolean
  listings: MarketplaceListing[]
  count: number
}

const PAGE_SIZE = 18 // 18 listings per page

export function useMarketplaceListings() {
  return useInfiniteQuery<MarketplaceListingsResponse>({
    queryKey: queryKeys.listings(),
    queryFn: async ({ pageParam = 0 }) => {
      const page = typeof pageParam === 'number' ? pageParam : 0
      const limit = PAGE_SIZE
      const offset = page * PAGE_SIZE

      logger.info('Fetching marketplace listings', { page, limit, offset })

      const response = await fetch(
        `/api/marketplace/listings?limit=${limit}&offset=${offset}`,
        {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        logger.error('Failed to fetch listings', {
          status: response.status,
          error: errorData,
        })
        throw new Error(errorData.error || 'Failed to fetch listings')
      }

      const data = await response.json()
      
      // Ensure listings array always exists to prevent undefined errors
      if (!data || typeof data !== 'object') {
        return {
          success: true,
          listings: [],
          count: 0,
        }
      }
      
      if (!Array.isArray(data.listings)) {
        data.listings = []
      }
      
      if (typeof data.count !== 'number') {
        data.count = data.listings.length
      }
      
      logger.info('Marketplace listings fetched', {
        page,
        count: data.listings.length,
        total: data.count,
      })

      return {
        success: data.success ?? true,
        listings: data.listings,
        count: data.count,
      }
    },
    getNextPageParam: (lastPage, allPages) => {
      // Guard against undefined pages or listings
      if (!lastPage || !lastPage.listings || !Array.isArray(lastPage.listings)) {
        return undefined
      }
      
      // Guard against undefined allPages
      if (!allPages || !Array.isArray(allPages)) {
        return undefined
      }
      
      const totalFetched = allPages.reduce((sum, page) => {
        // Safely access listings array with null checks
        if (!page || !page.listings || !Array.isArray(page.listings)) {
          return sum
        }
        return sum + page.listings.length
      }, 0)
      
      const total = lastPage.count || 0
      
      // If we've fetched all listings, return undefined to stop pagination
      if (totalFetched >= total) {
        return undefined
      }
      
      // Return next page number
      return allPages.length
    },
    initialPageParam: 0,
    staleTime: 1000 * 15, // 15 seconds - listings change frequently
    gcTime: 1000 * 60 * 5, // 5 minutes
  })
}

