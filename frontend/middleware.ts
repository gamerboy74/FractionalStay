import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { securityMiddleware } from './middleware.security'

/**
 * Middleware for security headers, CORS, and request validation
 */
export function middleware(request: NextRequest) {
  // Run security middleware first
  const securityResponse = securityMiddleware(request)
  if (securityResponse) {
    return securityResponse
  }

  const response = NextResponse.next()

  // Security headers (additional to next.config.js)
  response.headers.set('X-DNS-Prefetch-Control', 'on')
  
  // Only add Strict-Transport-Security in production (also in next.config.js)
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    )
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)).*)',
  ],
}
