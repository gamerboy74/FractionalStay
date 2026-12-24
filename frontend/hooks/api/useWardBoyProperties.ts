/**
 * Ward Boy Properties Hook with React Query
 * Fetches properties assigned to a ward boy wallet address
 */

import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { logger } from '@/lib/logger'

export interface WardBoyPropertyDetails {
  id: string
  token_id: number
  name: string
  city: string
  state: string
  address: string
  location: string
}

export interface WardBoyPropertiesData {
  propertyIds: number[]
  propertyDetailsMap: Record<number, WardBoyPropertyDetails>
}

export function useWardBoyProperties(address: string | undefined, isConnected: boolean) {
  return useQuery<WardBoyPropertiesData>({
    queryKey: ['ward-boy', 'properties', address || ''],
    queryFn: async () => {
      if (!address || !isConnected || !supabase) {
        return {
          propertyIds: [],
          propertyDetailsMap: {},
        }
      }

      logger.info('Fetching ward boy properties', { address })

      // Query ward_boy_mappings table for this address
      const { data, error } = await supabase
        .from('ward_boy_mappings')
        .select('property_id')
        .eq('ward_boy_address', address.toLowerCase())
        .eq('is_active', true)

      if (error) {
        logger.error('Error fetching ward boy properties', { error, address })
        throw error
      }

      const propertyIds =
        (data as { property_id: number }[] | null)?.map((row) => row.property_id) || []

      // Fetch property details for all assigned properties
      let propertyDetailsMap: Record<number, WardBoyPropertyDetails> = {}

      if (propertyIds.length > 0) {
        const { data: propertiesData, error: propertiesError } = await supabase
          .from('properties')
          .select('id, token_id, name, city, state, address, location')
          .in('token_id', propertyIds)

        if (propertiesError) {
          logger.error('Error fetching property details', {
            error: propertiesError,
            address,
          })
        } else if (propertiesData && Array.isArray(propertiesData)) {
          propertiesData.forEach((prop: any) => {
            propertyDetailsMap[prop.token_id] = prop as WardBoyPropertyDetails
          })
        }
      }

      logger.info('Ward boy properties fetched', {
        address,
        count: propertyIds.length,
      })

      return {
        propertyIds,
        propertyDetailsMap,
      }
    },
    enabled: !!address && isConnected && !!supabase,
    staleTime: 1000 * 60, // 1 minute
    gcTime: 1000 * 60 * 5, // 5 minutes
  })
}

