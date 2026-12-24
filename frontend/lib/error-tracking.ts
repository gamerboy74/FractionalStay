/**
 * Error Tracking Utilities
 * Centralized error tracking and reporting
 */

import { logger } from './logger.enhanced'

export interface ErrorReport {
  message: string
  stack?: string
  name: string
  timestamp: string
  sessionId: string
  userId?: string
  url?: string
  userAgent?: string
  context?: Record<string, any>
  severity: 'low' | 'medium' | 'high' | 'critical'
}

/**
 * Determine error severity
 */
function getErrorSeverity(error: Error, context?: Record<string, any>): ErrorReport['severity'] {
  // Critical: Network errors, authentication failures
  if (
    error.message.includes('Network') ||
    error.message.includes('Failed to fetch') ||
    error.message.includes('Unauthorized') ||
    error.message.includes('Forbidden')
  ) {
    return 'critical'
  }

  // High: Database errors, contract errors
  if (
    error.message.includes('Database') ||
    error.message.includes('Contract') ||
    error.message.includes('Transaction failed')
  ) {
    return 'high'
  }

  // Medium: Validation errors, rate limiting
  if (
    error.message.includes('Validation') ||
    error.message.includes('Rate limit') ||
    error.message.includes('Invalid')
  ) {
    return 'medium'
  }

  // Low: Everything else
  return 'low'
}

/**
 * Track error with context
 */
export function trackError(
  error: Error | unknown,
  context?: Record<string, any>,
  userId?: string
): void {
  const errorObj = error instanceof Error ? error : new Error(String(error))
  
  const report: ErrorReport = {
    message: errorObj.message,
    stack: errorObj.stack,
    name: errorObj.name,
    timestamp: new Date().toISOString(),
    sessionId: logger.getSessionId(),
    userId,
    context,
    severity: getErrorSeverity(errorObj, context),
  }

  // Add browser context if available
  if (typeof window !== 'undefined') {
    report.url = window.location.href
    report.userAgent = navigator.userAgent
  }

  // Log error
  logger.error('Error tracked', errorObj, {
    ...context,
    severity: report.severity,
    userId,
  })

  // Send to error tracking service (handled by logger)
}

/**
 * Track unhandled errors
 */
export function setupGlobalErrorHandling(): void {
  if (typeof window === 'undefined') {
    return
  }

  // Track unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const error = event.reason instanceof Error 
      ? event.reason 
      : new Error(String(event.reason))
    
    trackError(error, {
      type: 'unhandled-rejection',
      promise: true,
    })
  })

  // Track JavaScript errors
  window.addEventListener('error', (event) => {
    const error = event.error || new Error(event.message)
    trackError(error, {
      type: 'javascript-error',
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    })
  })
}

/**
 * Track React error boundary errors
 */
export function trackReactError(
  error: Error,
  errorInfo: { componentStack?: string }
): void {
  trackError(error, {
    type: 'react-error',
    componentStack: errorInfo.componentStack,
  })
}

/**
 * Track API errors
 */
export function trackAPIError(
  error: Error,
  endpoint: string,
  method: string,
  statusCode?: number
): void {
  trackError(error, {
    type: 'api-error',
    endpoint,
    method,
    statusCode,
  })
}

/**
 * Track contract/RPC errors
 */
export function trackContractError(
  error: Error,
  contractAddress?: string,
  functionName?: string
): void {
  trackError(error, {
    type: 'contract-error',
    contractAddress,
    functionName,
  })
}


