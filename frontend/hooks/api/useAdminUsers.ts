/**
 * Admin Users Hook with React Query
 * Fetches all users for admin management
 */

import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { logger } from '@/lib/logger'
import { getAuthHeaders, useAuthState } from '@/lib/client-auth'

export interface AdminUser {
  wallet_address: string
  name: string | null
  email: string | null
  role: string
  kyc_status: string
  created_at: string
}

export interface AdminUsersResponse {
  users: AdminUser[]
}

export function useAdminUsers() {
  const { address } = useAccount()
  const isAuth = useAuthState(address) // Reactive authentication state

  return useQuery<AdminUsersResponse>({
    queryKey: ['admin', 'users', address], // Include address in key so it refetches when address changes
    queryFn: async () => {
      logger.info('Fetching admin users', { address, isAuth })

      // Get authentication headers
      const authHeaders = getAuthHeaders(address)
      
      logger.debug('Auth headers check', {
        hasWalletAddress: !!authHeaders['x-wallet-address'],
        hasSignature: !!authHeaders['x-signature'],
        hasMessage: !!authHeaders['x-message'],
        address,
      })

      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        logger.warn('No authentication headers available for admin users request', {
          address,
          headers: Object.keys(authHeaders),
        })
        throw new Error('Authentication required. Please connect your wallet and sign the message.')
      }

      logger.info('Sending authenticated request', {
        address,
        hasHeaders: true,
      })

      const response = await fetch('/api/admin/users/list', {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          ...authHeaders,
        },
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = errorText || 'Failed to fetch users'
        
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
        
        logger.error('Failed to fetch admin users', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorMessage)
      }

      const data = await response.json()

      logger.info('Admin users fetched', {
        count: data.users?.length || 0,
      })

      return {
        users: data.users || [],
      }
    },
    enabled: !!address && isAuth, // Only fetch when wallet is connected and authenticated (reactive)
    staleTime: 1000 * 60, // 1 minute - reduce refetch frequency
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

