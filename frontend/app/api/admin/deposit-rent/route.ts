import { NextRequest, NextResponse } from 'next/server'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateNumber } from '@/lib/input-validator'
import { withRole, UserRole } from '@/lib/auth-middleware'

// Disable Next.js caching - rent deposit is a write operation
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
      const { tokenId, amount } = body

      // Validate inputs
      const validatedTokenId = validateNumber(tokenId, 'tokenId', 0);
      if (validatedTokenId instanceof NextResponse) {
        return validatedTokenId;
      }

      const validatedAmount = validateNumber(amount, 'amount', 0);
      if (validatedAmount instanceof NextResponse) {
        return validatedAmount;
      }

      // In production, this would call the relayer service
      // For MVP, we'll return a message indicating the relayer should be used
      logger.info('Rent deposit request received', { tokenId: validatedTokenId, amount: validatedAmount, admin: walletAddress });
      return NextResponse.json({
        message: `Rent deposit request received: ${validatedAmount} USDC for property ${validatedTokenId}. Use the relayer service to execute this transaction.`,
      })
    } catch (error: unknown) {
      logger.error('Error in deposit-rent API', error)
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Internal server error',
        500,
        sanitizedError,
        'INTERNAL_ERROR'
      )
    }
  });
}







