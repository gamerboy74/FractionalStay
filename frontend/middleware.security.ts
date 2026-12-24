/**
 * Security Middleware
 * Enhanced security middleware for Next.js
 */

import { NextRequest, NextResponse } from 'next/server'
import { validateHeaders, handleCORS, getCORSHeaders } from '@/lib/request-validator'
import { logger } from '@/lib/logger'

/**
 * Security middleware
 * Validates requests and adds security headers
 */
export function securityMiddleware(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl

  // Handle CORS preflight
  const corsResponse = handleCORS(request)
  if (corsResponse) {
    return corsResponse
  }

  // Validate headers for API routes
  if (pathname.startsWith('/api/')) {
    const headersValidation = validateHeaders(request)
    if (!headersValidation.valid) {
      logger.warn('Invalid request headers', {
        path: pathname,
        error: headersValidation.error,
      })
      
      const origin = request.headers.get('origin')
      return NextResponse.json(
        { error: headersValidation.error || 'Invalid request headers' },
        {
          status: 400,
          headers: getCORSHeaders(origin),
        }
      )
    }
  }

  return null
}


