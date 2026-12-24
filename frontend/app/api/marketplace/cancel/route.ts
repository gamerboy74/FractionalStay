import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'

// Disable Next.js caching - listing cancellation is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * POST /api/marketplace/cancel
 * Update marketplace listing status to CANCELLED after blockchain cancellation
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'WRITE' })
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
      )
    }

    const body = await request.json()
    const { listingId } = body

    // Validate required fields - accept both string and number
    if (!listingId) {
      return handleValidationError('listingId is required', 'listingId')
    }

    // Convert to string if it's a number
    const listingIdStr = String(listingId).trim()
    if (listingIdStr.length === 0) {
      return handleValidationError('listingId cannot be empty', 'listingId')
    }

    // Convert to number for database query
    const listingIdNum = Number(listingIdStr)
    if (isNaN(listingIdNum) || listingIdNum <= 0) {
      return handleValidationError('listingId must be a valid positive number', 'listingId')
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { status: 503 }
      )
    }

    logger.info('Updating listing status to DELISTED', { listingId: listingIdNum })

    // Update listing status to DELISTED (cancelled listings)
    const { data, error } = await (supabaseAdmin as any)
      .from('marketplace_listings')
      .update({
        status: 'DELISTED',
        updated_at: new Date().toISOString()
      })
      .eq('listing_id', listingIdNum)
      .select()
      .single()

    if (error) {
      logger.error('Error cancelling listing', error, { listingId: listingIdNum })
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to cancel listing',
        500,
        sanitizedError,
        'DATABASE_ERROR'
      )
    }

    if (!data) {
      logger.warn('Listing not found in database', { listingId: listingIdNum })
      return createErrorResponse(
        'Listing not found',
        404,
        undefined,
        'NOT_FOUND'
      )
    }

    logger.info('Listing cancelled successfully', { listingId: listingIdNum, status: data.status })

    return NextResponse.json({
      success: true,
      listing: data
    })
  } catch (error: unknown) {
    logger.error('Error in cancel listing API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
