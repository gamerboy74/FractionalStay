import { NextResponse } from 'next/server'
import { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { validateTokenId } from '@/lib/input-validator'
import { sanitizeError, createErrorResponse, handleDatabaseError } from '@/lib/api-errors'

// Disable Next.js caching - property details can change
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * GET /api/properties/[tokenId]
 * Fetch property details by token ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { tokenId: string } }
) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'READ' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { 
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          }
        }
      )
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { 
          status: 503,
          headers: getNoCacheHeaders(),
        }
      )
    }

    // Validate token ID
    let validatedTokenId: number
    try {
      validatedTokenId = validateTokenId(params.tokenId)
    } catch (error) {
      return createErrorResponse(
        'Invalid token ID format',
        400,
        sanitizeError(error),
        'VALIDATION_ERROR'
      )
    }

    // Select all fields for property details page (needed for full property display)
    // But we keep it as SELECT * since the details page needs all property data
    // This is acceptable as it's a single row query by primary key
    const { data, error } = await (supabaseAdmin as any)
      .from('properties')
      .select('*')
      .eq('token_id', validatedTokenId)
      .single()

    if (error) {
      // PGRST116 means no rows returned
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { exists: false },
          { 
            status: 404,
            headers: getNoCacheHeaders(),
          }
        )
      }
      return handleDatabaseError(error, 'property fetch')
    }

    logger.debug('Property fetched', { tokenId: validatedTokenId })

    return NextResponse.json({
      exists: true,
      property: data
    }, {
      headers: getNoCacheHeaders(),
    })

  } catch (error: unknown) {
    logger.error('Error fetching property', error, { tokenId: params.tokenId })
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch property',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}

/**
 * PATCH /api/properties/[tokenId]
 * Update property (e.g., reduce available shares after purchase)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { tokenId: string } }
) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'WRITE' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { 
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          }
        }
      )
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { 
          status: 503,
          headers: getNoCacheHeaders(),
        }
      )
    }

    // Validate token ID
    let validatedTokenId: number
    try {
      validatedTokenId = validateTokenId(params.tokenId)
    } catch (error) {
      return createErrorResponse(
        'Invalid token ID format',
        400,
        sanitizeError(error),
        'VALIDATION_ERROR'
      )
    }

    const body = await request.json()

    const { data, error } = await (supabaseAdmin as any)
      .from('properties')
      .update(body)
      .eq('token_id', validatedTokenId)
      .select()
      .single()

    if (error) {
      return handleDatabaseError(error, 'property update')
    }

    logger.info('Property updated', { tokenId: validatedTokenId, updates: Object.keys(body) })

    return NextResponse.json({
      success: true,
      property: data
    }, {
      headers: getNoCacheHeaders(),
    })

  } catch (error: unknown) {
    logger.error('Error updating property', error, { tokenId: params.tokenId })
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to update property',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
