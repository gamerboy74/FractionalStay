import { NextRequest, NextResponse } from 'next/server'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateNumber } from '@/lib/input-validator'
import { withRole, UserRole } from '@/lib/auth-middleware'

// Disable Next.js caching - property creation is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

export async function POST(request: NextRequest) {
  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting
      const rateLimitResult = await rateLimit(request, { routeType: 'ADMIN' });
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
            },
          }
        );
      }

      const body = await request.json()
      const { name, location, totalShares, pricePerShare } = body

      // Validate required fields
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return handleValidationError('name is required and must be a non-empty string', 'name')
      }

      if (!location || typeof location !== 'string' || location.trim().length === 0) {
        return handleValidationError('location is required and must be a non-empty string', 'location')
      }

      const validatedTotalShares = validateNumber(totalShares, 'totalShares', 1);
      if (validatedTotalShares instanceof NextResponse) {
        return validatedTotalShares;
      }

      const validatedPricePerShare = validateNumber(pricePerShare, 'pricePerShare', 0);
      if (validatedPricePerShare instanceof NextResponse) {
        return validatedPricePerShare;
      }

      // In production, this would call the relayer service
      // For now, return instructions
      logger.info('Property creation request received', { name, location, totalShares: validatedTotalShares, pricePerShare: validatedPricePerShare, admin: walletAddress });
      return NextResponse.json({
        success: true,
        message: 'To create properties on blockchain, run: npm run setup (in contracts directory)',
        instructions: [
          '1. Open terminal in /contracts directory',
          '2. Run: npm run setup',
          '3. This will create properties on-chain',
          '4. Refresh the page to see new properties'
        ],
        propertyDetails: {
          name,
          location,
          totalShares: validatedTotalShares,
          pricePerShare: validatedPricePerShare
        }
      })
    } catch (error: unknown) {
      logger.error('Error in create-property API', error)
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to process request',
        500,
        sanitizedError,
        'INTERNAL_ERROR'
      )
    }
  });
}
