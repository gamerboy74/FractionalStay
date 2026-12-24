'use client'

import { useState, useEffect } from 'react'

/**
 * Client-side authentication utilities
 * Functions to get authentication headers for API requests
 */

/**
 * Get authentication headers from sessionStorage
 * Returns headers with walletAddress, signature, and message if available
 * @param walletAddress - The wallet address to get auth for
 * @returns Headers object with auth data, or empty object if not authenticated
 */
export function getAuthHeaders(walletAddress: string | undefined): Record<string, string> {
  if (!walletAddress || typeof window === 'undefined') {
    return {}
  }

  try {
    const authKey = `wallet_auth_${walletAddress}`
    const signature = sessionStorage.getItem(`${authKey}_signature`)
    const message = sessionStorage.getItem(`${authKey}_message`)

    // Validate all values are strings and not empty
    if (signature && message && walletAddress) {
      // Ensure all values are valid strings (no null/undefined)
      const cleanWalletAddress = String(walletAddress).trim()
      const cleanSignature = String(signature).trim()
      const cleanMessage = String(message).trim()

      // Validate they're not empty after trimming
      if (cleanWalletAddress && cleanSignature && cleanMessage) {
        // Base64 encode the message to handle newlines and special characters in HTTP headers
        // HTTP headers cannot contain newlines, so we encode it
        const encodedMessage = btoa(cleanMessage)
        
        return {
          'x-wallet-address': cleanWalletAddress,
          'x-signature': cleanSignature,
          'x-message': encodedMessage,
          'x-message-encoded': 'true', // Flag to indicate message is base64 encoded
        }
      }
    }
  } catch (error) {
    // sessionStorage might not be available (SSR, private mode, etc.)
    console.warn('Failed to get auth headers from sessionStorage', error)
  }

  return {}
}

/**
 * Check if wallet is authenticated
 * @param walletAddress - The wallet address to check
 * @returns true if authenticated (has all required auth data)
 */
export function isAuthenticated(walletAddress: string | undefined): boolean {
  if (!walletAddress || typeof window === 'undefined') {
    return false
  }

  try {
    const authKey = `wallet_auth_${walletAddress}`
    const hasFlag = sessionStorage.getItem(authKey) === 'true'
    const hasSignature = !!sessionStorage.getItem(`${authKey}_signature`)
    const hasMessage = !!sessionStorage.getItem(`${authKey}_message`)
    
    // Must have all three: flag, signature, and message
    return hasFlag && hasSignature && hasMessage
  } catch {
    return false
  }
}

/**
 * Hook to get reactive authentication state
 * This makes authentication state reactive so React Query can react to changes
 * @param walletAddress - The wallet address to check
 * @returns true if authenticated
 */
export function useAuthState(walletAddress: string | undefined): boolean {
  const [isAuth, setIsAuth] = useState(() => isAuthenticated(walletAddress))

  useEffect(() => {
    if (!walletAddress || typeof window === 'undefined') {
      setIsAuth(false)
      return
    }

    // Check initial state
    const currentAuth = isAuthenticated(walletAddress)
    setIsAuth(currentAuth)

    // If already authenticated, no need to poll
    if (currentAuth) {
      return
    }

    // Watch for changes in sessionStorage (poll until authenticated)
    const checkAuth = () => {
      const newAuth = isAuthenticated(walletAddress)
      setIsAuth(prev => {
        if (newAuth !== prev) {
          return newAuth
        }
        return prev
      })
    }

    // Check periodically (in case auth completes asynchronously)
    // Check every second until authenticated
    const interval = setInterval(checkAuth, 1000)

    // Also listen to storage events (for cross-tab updates)
    window.addEventListener('storage', checkAuth)

    return () => {
      clearInterval(interval)
      window.removeEventListener('storage', checkAuth)
    }
  }, [walletAddress]) // Only depend on walletAddress

  return isAuth
}

