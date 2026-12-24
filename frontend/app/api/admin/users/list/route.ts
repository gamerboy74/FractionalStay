import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase'
import { DYNAMIC_ROUTE_CONFIG, getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { withRole, UserRole } from '@/lib/auth-middleware'

// Disable Next.js caching - admin users list is dynamic
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

export async function GET(request: NextRequest) {
  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting - use wallet address for authenticated users (higher limits)
      const rateLimitResult = await rateLimit(request, { 
        routeType: 'ADMIN',
        walletAddress: walletAddress // Pass wallet address for higher limits
      });
      if (!rateLimitResult.success) {
        return NextResponse.json(
          {
            error: 'Too many requests',
            message: 'Rate limit exceeded. Please try again later.',
            retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
          },
          {
            status: 429,
            headers: {
              'X-RateLimit-Limit': rateLimitResult.limit.toString(),
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil(
                (rateLimitResult.reset - Date.now()) / 1000
              ).toString(),
              ...getNoCacheHeaders(),
            },
          }
        );
      }

      const supabase = createClient()
      if (!supabase) {
        return createErrorResponse('Database connection failed', 500, undefined, 'CONFIG_ERROR')
      }

      const { data: users, error } = await supabase
        .from('users')
        .select('wallet_address, name, email, role, kyc_status, created_at')
        .order('created_at', { ascending: false })

      if (error) {
        logger.error('Error fetching users', error)
        const sanitizedError = sanitizeError(error)
        return createErrorResponse(
          'Failed to fetch users',
          500,
          sanitizedError,
          'DATABASE_ERROR'
        )
      }

      return NextResponse.json({ users: users || [] }, {
        headers: getNoCacheHeaders(),
      })

    } catch (error: unknown) {
      logger.error('Error in users list API', error)
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to fetch users',
        500,
        sanitizedError,
        'INTERNAL_ERROR'
      )
    }
  });
}
