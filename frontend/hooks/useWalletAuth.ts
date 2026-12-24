'use client'

import { useEffect, useCallback } from 'react'
import { useAccount, useSignMessage } from 'wagmi'
import { logger } from '@/lib/logger'

/**
 * Custom hook to handle wallet authentication via signature
 * This fixes MetaMask authorization issues by requesting a signature on connect
 */
export function useWalletAuth() {
  const { address, isConnected, connector } = useAccount()
  const { signMessageAsync } = useSignMessage()

  const authenticateWallet = useCallback(async (): Promise<boolean> => {
    if (!address || !isConnected) {
      logger.warn('Cannot authenticate: wallet not connected', { address, isConnected })
      return false
    }

    try {
      // Check if we've already authenticated this session
      const authKey = `wallet_auth_${address}`
      const alreadyAuthed = sessionStorage.getItem(authKey)
      const hasSignature = sessionStorage.getItem(`${authKey}_signature`)
      const hasMessage = sessionStorage.getItem(`${authKey}_message`)
      
      // Only skip if we have all auth data (boolean flag, signature, and message)
      if (alreadyAuthed && hasSignature && hasMessage) {
        logger.debug('Wallet already authenticated this session', { address })
        return true
      }
      
      // If we have the flag but missing signature/message, clear it and re-authenticate
      if (alreadyAuthed && (!hasSignature || !hasMessage)) {
        logger.debug('Auth data incomplete, re-authenticating', { address })
        sessionStorage.removeItem(authKey)
        sessionStorage.removeItem(`${authKey}_signature`)
        sessionStorage.removeItem(`${authKey}_message`)
      }

      // Request signature to authorize the dApp
      const message = `Welcome to FractionalStay!\n\nSign this message to verify your wallet ownership.\n\nThis request will not trigger a blockchain transaction or cost any gas fees.\n\nWallet: ${address}\nTimestamp: ${Date.now()}`
      
      logger.info('Requesting wallet signature for authorization', { address })
      
      const signature = await signMessageAsync({ message })
      
      if (signature) {
        // Store authentication data in session (including signature and message for API calls)
        sessionStorage.setItem(authKey, 'true')
        sessionStorage.setItem(`${authKey}_signature`, signature)
        sessionStorage.setItem(`${authKey}_message`, message)
        logger.info('Wallet authenticated successfully', { 
          address,
          signatureLength: signature.length 
        })
        return true
      }
      
      return false
    } catch (error: any) {
      // User rejected signature - this is okay, app will still work
      if (error?.message?.includes('User rejected')) {
        logger.warn('User rejected signature request', { address })
      } else {
        logger.error('Error authenticating wallet', error, { address })
      }
      return false
    }
  }, [address, isConnected, signMessageAsync])

  // Auto-authenticate when wallet connects - immediately request signature
  useEffect(() => {
    if (isConnected && address) {
      // Request signature immediately when wallet connects
      authenticateWallet()
    }
  }, [isConnected, address, authenticateWallet])

  return {
    isAuthenticated: isConnected && !!sessionStorage.getItem(`wallet_auth_${address}`),
    authenticate: authenticateWallet,
  }
}
