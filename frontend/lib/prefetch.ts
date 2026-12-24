/**
 * Prefetching Utilities
 * Prefetches data on user interaction (hover, navigation intent) to improve perceived performance
 */

import { QueryClient } from '@tanstack/react-query'
import { queryKeys } from './queryClient'
import { logger } from './logger'

/**
 * Prefetch property data on hover
 */
export async function prefetchProperty(
  queryClient: QueryClient,
  tokenId: number
): Promise<void> {
  try {
    // Prefetch property metadata (from API)
    await queryClient.prefetchQuery({
      queryKey: queryKeys.property(tokenId),
      // The actual query function should be provided by the hook
      // This is a placeholder - hooks should export their query functions
    })

    logger.debug('Prefetched property data', { tokenId })
  } catch (error) {
    logger.warn('Failed to prefetch property', { tokenId, error })
    // Don't throw - prefetch failures shouldn't break the UI
  }
}

/**
 * Prefetch portfolio data
 */
export async function prefetchPortfolio(
  queryClient: QueryClient,
  address: string
): Promise<void> {
  try {
    await queryClient.prefetchQuery({
      queryKey: queryKeys.portfolio(address),
    })

    logger.debug('Prefetched portfolio data', { address })
  } catch (error) {
    logger.warn('Failed to prefetch portfolio', { address, error })
  }
}

/**
 * Prefetch marketplace listings
 */
export async function prefetchMarketplaceListings(
  queryClient: QueryClient,
  filters?: { tokenId?: number; seller?: string; active?: boolean }
): Promise<void> {
  try {
    await queryClient.prefetchQuery({
      queryKey: queryKeys.listings(filters),
    })

    logger.debug('Prefetched marketplace listings', { filters })
  } catch (error) {
    logger.warn('Failed to prefetch marketplace listings', { filters, error })
  }
}

/**
 * Prefetch user role and KYC status
 */
export async function prefetchUserData(
  queryClient: QueryClient,
  address: string
): Promise<void> {
  try {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: queryKeys.userRole(address),
      }),
      queryClient.prefetchQuery({
        queryKey: queryKeys.kycStatus(address),
      }),
    ])

    logger.debug('Prefetched user data', { address })
  } catch (error) {
    logger.warn('Failed to prefetch user data', { address, error })
  }
}


