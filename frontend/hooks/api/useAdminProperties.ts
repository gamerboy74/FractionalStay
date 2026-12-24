/**
 * Admin Properties Hook with React Query
 * Fetches all properties for admin management
 */

import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { logger } from '@/lib/logger'
import { getAuthHeaders, useAuthState } from '@/lib/client-auth'

export interface AdminProperty {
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

export interface AdminPropertiesResponse {
  properties: AdminProperty[]
}

export function useAdminProperties() {
  const { address } = useAccount()
  const isAuth = useAuthState(address) // Reactive authentication state

  return useQuery<AdminPropertiesResponse>({
    queryKey: ['admin', 'properties', address], // Include address in key so it refetches when address changes
    queryFn: async () => {
      logger.info('Fetching admin properties', { address, isAuth })

      // Get authentication headers
      const authHeaders = getAuthHeaders(address)
      
      logger.debug('Auth headers check', {
        hasWalletAddress: !!authHeaders['x-wallet-address'],
        hasSignature: !!authHeaders['x-signature'],
        hasMessage: !!authHeaders['x-message'],
        address,
      })

      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        logger.warn('No authentication headers available for admin properties request', {
          address,
          headers: Object.keys(authHeaders),
        })
        throw new Error('Authentication required. Please connect your wallet and sign the message.')
      }

      logger.info('Sending authenticated request', {
        address,
        hasHeaders: true,
      })

      const response = await fetch('/api/admin/properties/list', {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          ...authHeaders,
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = errorText || 'Failed to fetch properties'
        
        // Handle rate limit errors specially
        if (response.status === 429) {
          try {
            const errorData = JSON.parse(errorText)
            const retryAfter = errorData.retryAfter || 60
            errorMessage = `Rate limit exceeded. Please wait ${retryAfter} seconds before trying again.`
          } catch {
            errorMessage = 'Rate limit exceeded. Please wait before trying again.'
          }
        }
        
        logger.error('Failed to fetch admin properties', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorMessage)
      }

      const data = await response.json()

      logger.info('Admin properties fetched', {
        count: data.properties?.length || 0,
      })

      return {
        properties: data.properties || [],
      }
    },
    enabled: !!address && isAuth, // Only fetch when wallet is connected and authenticated (reactive)
    staleTime: 1000 * 60, // 1 minute - increase to reduce refetch frequency
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    refetchOnMount: true, // Refetch when component mounts (tab switch)
    retry: (failureCount, error: any) => {
      // Don't retry on rate limit errors
      if (error?.message?.includes('Rate limit')) {
        return false
      }
      // Retry up to 2 times for other errors
      return failureCount < 2
    },
    retryDelay: (attemptIndex) => {
      // Exponential backoff: 1s, 2s, 4s
      return Math.min(1000 * 2 ** attemptIndex, 4000)
    },
  })
}

