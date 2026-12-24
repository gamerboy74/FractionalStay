/**
 * Console Filter Utility
 * Filters out harmless WalletConnect and other SDK messages in development
 */

/**
 * Filter console messages from WalletConnect and other SDKs
 * Only filters in development - production logs everything
 */
export function setupConsoleFilter() {
  if (typeof window === 'undefined' || process.env.NODE_ENV === 'production') {
    return
  }

  const originalError = console.error
  const originalWarn = console.warn
  const originalLog = console.log

  // Patterns to filter (harmless SDK messages)
  const filterPatterns = [
    // WalletConnect relayer subscription messages
    /Restore will override\. subscription/i,
    /subscription:.*topic/i,
    /core\/relayer\/subscription/i,
    /Subscribing to .* failed, please try again/i,
    // MetaMask SDK messages
    /pelagus_healthCheck/i,
    /hasExperiencedNetworkDisruption/i,
    // Analytics SDK CSP errors (we've fixed CSP, but may still see errors during hot reload)
    /Analytics SDK:.*Failed to fetch/i,
    /Analytics SDK:.*Refused to connect/i,
    /Analytics SDK:.*TypeError/i,
    /AnalyticsSDKApiError/i,
  ]

  /**
   * Check if message should be filtered
   */
  function shouldFilter(args: any[]): boolean {
    const message = args
      .map(arg => {
        if (typeof arg === 'string') return arg
        if (arg && typeof arg === 'object') {
          // Check message property
          if (arg.msg) return String(arg.msg)
          if (arg.message) return String(arg.message)
          if (arg.context) return String(arg.context)
          // Stringify object for pattern matching
          try {
            return JSON.stringify(arg)
          } catch {
            return String(arg)
          }
        }
        return String(arg)
      })
      .join(' ')

    return filterPatterns.some(pattern => pattern.test(message))
  }

  // Override console.error
  console.error = (...args: any[]) => {
    if (!shouldFilter(args)) {
      originalError.apply(console, args)
    }
    // Silently filter WalletConnect messages
  }

  // Override console.warn
  console.warn = (...args: any[]) => {
    if (!shouldFilter(args)) {
      originalWarn.apply(console, args)
    }
  }

  // Override console.log (for verbose SDK logging)
  console.log = (...args: any[]) => {
    if (!shouldFilter(args)) {
      originalLog.apply(console, args)
    }
  }
}

