/**
 * User Info Hook with React Query
 * Fetches user information from API
 */

import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'

export interface UserInfo {
  name?: string
  email?: string
}

export function useUserInfo(address: string | undefined) {
  return useQuery<UserInfo | null>({
    queryKey: queryKeys.userProfile(address || ''),
    queryFn: async () => {
      if (!address) {
        throw new Error('Address is required')
      }

      const response = await fetch(`/api/users/${address}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        logger.warn('User info not found', {
          address,
          status: response.status,
        })
        return null
      }

      const data = await response.json()
      if (data.user) {
        return {
          name: data.user.name || null,
          email: data.user.email || null,
        }
      }

      return null
    },
    enabled: !!address,
    staleTime: 1000 * 60 * 5, // 5 minutes - user info changes infrequently
    gcTime: 1000 * 60 * 10, // 10 minutes
  })
}

