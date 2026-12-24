/**
 * Admin KYC Hook with React Query
 * Fetches all KYC documents for admin management
 */

import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { logger } from '@/lib/logger'
import { getAuthHeaders, useAuthState } from '@/lib/client-auth'

export interface KYCDocument {
  id: string
  user_wallet: string
  wallet_address: string
  full_name: string
  display_name?: string
  date_of_birth: string
  nationality: string
  address: string
  city: string
  state: string
  pincode: string
  id_type: string
  id_number: string
  address_proof_type: string
  document_hash: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  submitted_at: string
  reviewed_at?: string
  reviewed_by?: string
  rejection_reason?: string
  user_name?: string
  user_email?: string
}

export interface AdminKYCResponse {
  documents: KYCDocument[]
}

export function useAdminKYC() {
  const { address } = useAccount()
  const isAuth = useAuthState(address) // Reactive authentication state

  return useQuery<AdminKYCResponse>({
    queryKey: ['admin', 'kyc', address], // Include address in key so it refetches when address changes
    queryFn: async () => {
      logger.info('Fetching admin KYC documents', { address, isAuth })

      // Get authentication headers
      const authHeaders = getAuthHeaders(address)
      
      logger.debug('Auth headers check for KYC', {
        hasWalletAddress: !!authHeaders['x-wallet-address'],
        hasSignature: !!authHeaders['x-signature'],
        hasMessage: !!authHeaders['x-message'],
        address,
      })

      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        logger.warn('No authentication headers available for KYC request', {
          address,
          headers: Object.keys(authHeaders),
        })
        throw new Error('Authentication required. Please connect your wallet and sign the message.')
      }

      // Validate headers before using them
      const headers: Record<string, string> = {
        'Cache-Control': 'no-cache',
      }
      
      // Only add auth headers if they're valid strings
      if (authHeaders['x-wallet-address'] && typeof authHeaders['x-wallet-address'] === 'string') {
        headers['x-wallet-address'] = authHeaders['x-wallet-address']
      }
      if (authHeaders['x-signature'] && typeof authHeaders['x-signature'] === 'string') {
        headers['x-signature'] = authHeaders['x-signature']
      }
      if (authHeaders['x-message'] && typeof authHeaders['x-message'] === 'string') {
        headers['x-message'] = authHeaders['x-message']
      }
      if (authHeaders['x-message-encoded'] && typeof authHeaders['x-message-encoded'] === 'string') {
        headers['x-message-encoded'] = authHeaders['x-message-encoded']
      }

      logger.info('Sending authenticated KYC request', {
        address,
        hasHeaders: true,
      })

      const response = await fetch('/api/admin/kyc/list', {
        cache: 'no-store',
        headers,
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = errorText || 'Failed to fetch KYC documents'
        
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
        
        logger.error('Failed to fetch KYC documents', {
          status: response.status,
          error: errorText,
        })
        throw new Error(errorMessage)
      }

      const data = await response.json()

      logger.info('KYC documents fetched', {
        count: data.documents?.length || 0,
      })

      return {
        documents: data.documents || [],
      }
    },
    enabled: !!address && isAuth, // Only fetch when wallet is connected and authenticated (reactive)
    staleTime: 1000 * 60, // 1 minute - KYC status doesn't change that frequently
    gcTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    refetchOnMount: true, // Refetch when component mounts (tab switch)
    // Removed refetchInterval - too aggressive, causes rate limits
    // Use manual refetch or optimistic updates instead
    retry: (failureCount, error: any) => {
      // Don't retry on rate limit errors
      if (error?.message?.includes('Rate limit') || error?.message?.includes('429')) {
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

