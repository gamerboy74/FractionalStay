'use client'

import { useAccount, useReadContract } from 'wagmi'
import { useEffect, useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CONTRACTS, USER_REGISTRY_ABI } from '@/lib/contracts'
import { logger } from '@/lib/logger'

type UserRole = 'NONE' | 'CLIENT' | 'SELLER' | 'ADMIN'
type KYCStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'

interface UserProfile {
  role: UserRole
  kycStatus: KYCStatus
  name: string
  email: string
  documentHash: string
  exists: boolean
}

/**
 * Custom hook to fetch user role and KYC status from blockchain + database
 */
export function useUserRole() {
  const { address, isConnected } = useAccount()
  
  // Read user profile from blockchain
  const { data: profileData, isLoading: isLoadingChain, error, refetch } = useReadContract({
    address: CONTRACTS.UserRegistry,
    abi: USER_REGISTRY_ABI,
    functionName: 'getUserProfile',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && isConnected && CONTRACTS.UserRegistry !== '0x0000000000000000000000000000000000000000',
    }
  })

  // Fetch from database using React Query for caching and deduplication
  const { data: dbUserData, isLoading: isLoadingDb, error: dbError } = useQuery({
    queryKey: ['user', 'profile', address],
    queryFn: async () => {
      if (!address) return null
      
        logger.debug('Fetching user from database', { address })
        
        const response = await fetch(`/api/users/${address}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache'
          }
        })
        
        logger.debug('Response status', { status: response.status, address })
        
      if (!response.ok) {
        logger.warn('Response not OK', { status: response.status, address })
        return null
      }
        
          const data = await response.json()
          logger.debug('User data received', { address, exists: data.exists })
          
      if (data.exists) {
            logger.info('User role and KYC status', { 
              address, 
              role: data.user.role, 
              kycStatus: data.user.kyc_status 
            })
            logger.debug('User data fetched from database', { address })
        return data.user
      } else {
            logger.debug('User not found in database', { address })
        return null
          }
    },
    enabled: !!address,
    staleTime: 1000 * 60 * 2, // 2 minutes - user data doesn't change frequently
    gcTime: 1000 * 60 * 10, // 10 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  })

  const dbUser = dbUserData || null
  
  // Parse profile data (prefer blockchain, fallback to database) - memoized
  const profile = useMemo(() => {
    const dataArray = (profileData as any) || []
    const blockchainProfile: UserProfile = profileData ? {
      role: parseRole(dataArray[0] as number),
      kycStatus: parseKYCStatus(dataArray[1] as number),
      name: dataArray[2] as string,
      email: dataArray[3] as string,
      documentHash: dataArray[4] as string,
      exists: dataArray[5] as boolean,
    } : {
      role: 'NONE',
      kycStatus: 'NONE',
      name: '',
      email: '',
      documentHash: '',
      exists: false,
    }

    // Merge blockchain + database data (blockchain is source of truth)
    return {
      role: blockchainProfile.exists ? blockchainProfile.role : (dbUser?.role || 'NONE'),
      kycStatus: blockchainProfile.exists ? blockchainProfile.kycStatus : (dbUser?.kyc_status || 'NONE'),
      name: blockchainProfile.name || dbUser?.name || '',
      email: blockchainProfile.email || dbUser?.email || '',
      documentHash: blockchainProfile.documentHash || '',
      exists: blockchainProfile.exists || !!dbUser,
    }
  }, [profileData, dbUser])
  
  // Debug logging - only when profile actually changes
  useEffect(() => {
    if (address) {
      logger.debug('Final profile', {
        address,
        role: profile.role,
        kycStatus: profile.kycStatus,
        exists: profile.exists,
        fromBlockchain: !!(profileData as any)?.[5],
        fromDatabase: !!dbUser
      })
      logger.debug('Loading states', {
        isLoadingChain,
        isLoadingDb,
        totalLoading: isLoadingChain || isLoadingDb
      })
    }
  }, [address, profile.role, profile.kycStatus, profile.exists, isLoadingChain, isLoadingDb, profileData, dbUser])
  
  // Don't wait for blockchain if database has user info
  const actualLoading = dbUser ? isLoadingDb : (isLoadingChain || isLoadingDb)
  const actualError = error || dbError
  
  return {
    role: profile.role,
    kycStatus: profile.kycStatus,
    profile,
    isLoading: actualLoading,
    error: actualError,
    refetch,
    isRegistered: profile.exists,
    isKYCApproved: profile.kycStatus === 'APPROVED',
    isClient: profile.role === 'CLIENT',
    isSeller: profile.role === 'SELLER',
    isAdmin: profile.role === 'ADMIN',
  }
}

/**
 * Parse role enum from contract
 */
function parseRole(role: number): UserRole {
  switch (role) {
    case 0:
      return 'NONE'
    case 1:
      return 'CLIENT'
    case 2:
      return 'SELLER'
    case 3:
      return 'ADMIN'
    default:
      return 'NONE'
  }
}

/**
 * Parse KYC status enum from contract
 */
function parseKYCStatus(status: number): KYCStatus {
  switch (status) {
    case 0:
      return 'NONE'
    case 1:
      return 'PENDING'
    case 2:
      return 'APPROVED'
    case 3:
      return 'REJECTED'
    default:
      return 'NONE'
  }
}
