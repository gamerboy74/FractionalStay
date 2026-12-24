'use client'

import { WagmiProvider } from 'wagmi'
import { RainbowKitProvider } from '@rainbow-me/rainbowkit'
import { config } from '@/lib/wagmi'
import '@rainbow-me/rainbowkit/styles.css'
import { useEffect, useState } from 'react'
import { useWalletAuth } from '@/hooks/useWalletAuth'
import { AuthProvider } from '@/contexts/AuthContext'
import { ToastProvider } from '@/contexts/ToastContext'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { useAccount } from 'wagmi'
import { useUserRole } from '@/hooks/useUserRole'
import { useRouter, usePathname } from 'next/navigation'
import { logger } from '@/lib/logger.enhanced'
import { trackWebVitals, trackPageLoad } from '@/lib/performance'
import { setupGlobalErrorHandling } from '@/lib/error-tracking'
import { setupConsoleFilter } from '@/lib/console-filter'

// Wrapper component to use hooks inside providers
function WalletAuthWrapper({ children }: { children: React.ReactNode }) {
  useWalletAuth() // Auto-authenticates wallet on connect
  return <>{children}</>
}

// Registration guard - redirects unregistered users to /register
function RegistrationGuard({ children }: { children: React.ReactNode }) {
  const { isConnected, address } = useAccount()
  const { isRegistered, isLoading } = useUserRole()
  const router = useRouter()
  const pathname = usePathname()
  const [hasRedirected, setHasRedirected] = useState<string | null>(null)

  // Routes that don't require registration (users can browse these without being registered)
  // Only allow register page and property browsing pages - NOT home page
  const publicRoutes = ['/register']
  const isPublicRoute = publicRoutes.includes(pathname || '') || pathname?.startsWith('/properties') || pathname?.startsWith('/property/')

  useEffect(() => {
    // Reset redirect flag when address changes (different wallet)
    if (address && hasRedirected !== address) {
      setHasRedirected(null)
    }
  }, [address, hasRedirected])

  useEffect(() => {
    // Only check if wallet is connected
    if (!isConnected || !address) {
      setHasRedirected(null)
      return
    }

    // Don't redirect if we're already on register page
    if (pathname === '/register') {
      return
    }

    // Don't redirect if already redirected for this address
    if (hasRedirected === address) {
      return
    }

    // Wait for registration check to complete
    if (isLoading) {
      logger.debug('Registration check in progress, waiting...', { pathname })
      return
    }

    // If connected but not registered, redirect to /register immediately (only once)
    if (!isRegistered && hasRedirected !== address) {
      logger.info('User connected but not registered, redirecting to /register', { 
        pathname,
        address,
        isConnected,
        isLoading,
        isRegistered 
      })
      setHasRedirected(address)
      router.push('/register')
    } else if (isRegistered) {
      // Reset redirect flag if user becomes registered
      setHasRedirected(null)
    }
  }, [isConnected, isRegistered, isLoading, pathname, router, address, hasRedirected])

  return <>{children}</>
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    
    // Setup console filtering (filters harmless WalletConnect messages)
    setupConsoleFilter()
    
    // Setup monitoring
    setupGlobalErrorHandling()
    trackWebVitals()
    trackPageLoad()
    
    // Handle chunk loading errors (webpack chunk load failures)
    // This is common during hot reload in development
    if (typeof window !== 'undefined') {
      const handleChunkError = (event: ErrorEvent) => {
        if (event.message && event.message.includes('Loading chunk') && event.message.includes('failed')) {
          // In development, this is usually a hot reload issue - ignore it
          // In production, we might want to reload, but let's be conservative
          if (process.env.NODE_ENV === 'development') {
            // Silently ignore chunk errors during development (hot reload)
            event.preventDefault()
            return false
          }
        }
        return true
      }
      
      window.addEventListener('error', handleChunkError, true)
      
      // Cleanup
      return () => {
        window.removeEventListener('error', handleChunkError, true)
      }
    }
  }, [])

  if (!mounted) {
    return null
  }

  return (
    <QueryClientProvider client={queryClient}>
      <WagmiProvider config={config}>
        <RainbowKitProvider modalSize="compact">
          <AuthProvider>
            <ToastProvider>
              <WalletAuthWrapper>
                <RegistrationGuard>
                  {children}
                </RegistrationGuard>
              </WalletAuthWrapper>
            </ToastProvider>
          </AuthProvider>
        </RainbowKitProvider>
      </WagmiProvider>
    </QueryClientProvider>
  )
}







