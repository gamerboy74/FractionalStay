/**
 * Marketplace Mutations with Optimistic Updates
 * Provides optimistic updates for marketplace operations (purchase, cancel, create)
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'
import type { MarketplaceListing } from './useMarketplaceListings'

interface PurchaseListingParams {
  listingId: number
  amount?: number // For partial purchases
}

interface CancelListingParams {
  listingId: number
}

interface CreateListingParams {
  tokenId: number
  amount: number
  pricePerShare: number
}

/**
 * Purchase listing mutation with optimistic update
 */
export function usePurchaseListing() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: PurchaseListingParams) => {
      logger.info('Purchasing listing', params)
      
      const response = await fetch('/api/marketplace/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Purchase failed' }))
        throw new Error(error.error || 'Purchase failed')
      }

      return response.json()
    },
    onMutate: async (params) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.listings() })

      // Snapshot previous value
      const previousListings = queryClient.getQueryData<{ listings: MarketplaceListing[] }>(
        queryKeys.listings()
      )

      // Optimistically update: remove or reduce listing
      if (previousListings) {
        const updatedListings = previousListings.listings.map((listing) => {
          if (listing.listingId === params.listingId) {
            if (params.amount && params.amount < listing.sharesAmount) {
              // Partial purchase: reduce amount
              return {
                ...listing,
                sharesAmount: listing.sharesAmount - params.amount,
              }
            } else {
              // Full purchase: mark as inactive (will be filtered out)
              return {
                ...listing,
                status: 'SOLD',
              }
            }
          }
          return listing
        })

        queryClient.setQueryData(queryKeys.listings(), {
          ...previousListings,
          listings: updatedListings,
        })
      }

      return { previousListings }
    },
    onError: (error, params, context) => {
      // Rollback on error
      if (context?.previousListings) {
        queryClient.setQueryData(queryKeys.listings(), context.previousListings)
      }
      logger.error('Purchase listing failed', { error, params })
    },
    onSuccess: () => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: queryKeys.listings() })
      logger.info('Purchase listing succeeded')
    },
  })
}

/**
 * Cancel listing mutation with optimistic update
 */
export function useCancelListing() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: CancelListingParams) => {
      logger.info('Canceling listing', params)
      
      const response = await fetch('/api/marketplace/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Cancel failed' }))
        throw new Error(error.error || 'Cancel failed')
      }

      return response.json()
    },
    onMutate: async (params) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.listings() })

      const previousListings = queryClient.getQueryData<{ listings: MarketplaceListing[] }>(
        queryKeys.listings()
      )

      // Optimistically remove listing
      if (previousListings) {
        const updatedListings = previousListings.listings.map((listing) => {
          if (listing.listingId === params.listingId) {
            return {
              ...listing,
              status: 'CANCELLED',
            }
          }
          return listing
        })

        queryClient.setQueryData(queryKeys.listings(), {
          ...previousListings,
          listings: updatedListings,
        })
      }

      return { previousListings }
    },
    onError: (error, params, context) => {
      if (context?.previousListings) {
        queryClient.setQueryData(queryKeys.listings(), context.previousListings)
      }
      logger.error('Cancel listing failed', { error, params })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.listings() })
      logger.info('Cancel listing succeeded')
    },
  })
}

/**
 * Create listing mutation with optimistic update
 */
export function useCreateListing() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: CreateListingParams) => {
      logger.info('Creating listing', params)
      
      const response = await fetch('/api/marketplace/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Create listing failed' }))
        throw new Error(error.error || 'Create listing failed')
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidate listings to refetch with new listing
      queryClient.invalidateQueries({ queryKey: queryKeys.listings() })
      logger.info('Create listing succeeded')
    },
    onError: (error, params) => {
      logger.error('Create listing failed', { error, params })
    },
  })
}


