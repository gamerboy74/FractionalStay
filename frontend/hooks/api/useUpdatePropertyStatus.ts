/**
 * Hook for updating property status with optimistic updates
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { queryKeys } from '@/lib/queryClient'
import { logger } from '@/lib/logger'
import { getAuthHeaders } from '@/lib/client-auth'

interface UpdatePropertyStatusParams {
  propertyId: string
  status: 'ACTIVE' | 'DELISTED' | 'DRAFT' | 'SOLD'
}

export function useUpdatePropertyStatus() {
  const { address } = useAccount()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ propertyId, status }: UpdatePropertyStatusParams) => {
      if (!address) {
        throw new Error('Wallet not connected. Please connect your wallet first.')
      }

      // Get authentication headers
      const authHeaders = getAuthHeaders(address)
      
      if (!authHeaders['x-wallet-address'] || !authHeaders['x-signature'] || !authHeaders['x-message']) {
        throw new Error('Authentication required. Please reconnect your wallet and sign the message.')
      }

      // Prepare headers with auth
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      }
      
      if (authHeaders['x-wallet-address']) headers['x-wallet-address'] = authHeaders['x-wallet-address']
      if (authHeaders['x-signature']) headers['x-signature'] = authHeaders['x-signature']
      if (authHeaders['x-message']) headers['x-message'] = authHeaders['x-message']
      if (authHeaders['x-message-encoded']) headers['x-message-encoded'] = authHeaders['x-message-encoded']

      logger.info('Updating property status', { propertyId, status, address })

      const response = await fetch(`/api/admin/properties/${propertyId}/status`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ status })
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.error('Failed to update property status', { status: response.status, error: errorText })
        throw new Error(errorText || 'Failed to update property status')
      }

      return await response.json()
    },
    onMutate: async ({ propertyId, status }) => {
      if (!address) return
      
      // Cancel outgoing refetches - use exact keys that match the hooks
      const adminPropertiesKey = ['admin', 'properties', address] as const
      const propertyKey = queryKeys.property(Number(propertyId))
      await queryClient.cancelQueries({ queryKey: adminPropertiesKey })
      await queryClient.cancelQueries({ queryKey: propertyKey })

      // Snapshot previous values
      const previousProperties = queryClient.getQueryData(adminPropertiesKey)
      const previousProperty = queryClient.getQueryData(propertyKey)

      // Optimistically update properties list cache - use exact key with address
      queryClient.setQueryData(adminPropertiesKey, (old: any) => {
        if (!old?.properties) return old
        return {
          ...old,
          properties: old.properties.map((prop: any) =>
            prop.id === propertyId ? { ...prop, status } : prop
          ),
        }
      })

      // Optimistically update single property cache
      queryClient.setQueryData(propertyKey, (old: any) => {
        if (!old?.property) return old
        return {
          ...old,
          property: { ...old.property, status },
        }
      })

      return { previousProperties, previousProperty, adminPropertiesKey, propertyKey }
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousProperties && context?.adminPropertiesKey) {
        queryClient.setQueryData(context.adminPropertiesKey, context.previousProperties)
      }
      if (context?.previousProperty && context?.propertyKey) {
        queryClient.setQueryData(context.propertyKey, context.previousProperty)
      }
      logger.error('Error updating property status', error, { propertyId: variables.propertyId })
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: queryKeys.adminProperties() })
      if (address) {
        queryClient.invalidateQueries({ queryKey: queryKeys.adminStats() })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.property(Number(variables.propertyId)) })
      logger.info('Property status updated successfully', { propertyId: variables.propertyId, status: variables.status })
    },
  })
}

