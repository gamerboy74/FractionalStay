import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleNotFoundError } from '@/lib/api-errors'
import { validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - property details can change
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * GET /api/property/[tokenId]
 * Fetch property details from database by token ID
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
      )
    }

    // Validate token ID
    const validatedTokenId = validateNumber(params.tokenId, 'tokenId', 0)
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId
    }

    const tokenId = validatedTokenId.toString()

    if (!supabaseAdmin) {
      return createErrorResponse('Database not configured', 503, undefined, 'CONFIG_ERROR')
    }

    logger.info('Fetching property details', { tokenId })

    // Fetch property from database
    const { data: property, error } = await (supabaseAdmin as any)
      .from('properties')
      .select('*')
      .eq('token_id', tokenId)
      .single()

    if (error) {
      // If no rows returned, it's a 404
      if (error.code === 'PGRST116') {
        logger.warn('Property not found in database', { tokenId })
        return handleNotFoundError('Property')
      }
      logger.error('Error fetching property', error, { tokenId })
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Database error',
        500,
        sanitizedError,
        'DATABASE_ERROR'
      )
    }

    if (!property) {
      return handleNotFoundError('Property')
    }

    // Fetch property metadata from IPFS if available (with caching)
    let metadata = null
    if (property.metadata_uri) {
      try {
        // Use optimized metadata fetcher with caching
        const { fetchMetadataFromIPFS } = await import('@/lib/image-utils-optimized')
        metadata = await fetchMetadataFromIPFS(property.metadata_uri, {
          timeout: 10000,
          useCache: true,
        })
        if (metadata) {
          logger.debug('Fetched property metadata from IPFS', { tokenId, cached: false })
        }
      } catch (err) {
        logger.warn('Could not fetch property metadata', { tokenId, error: err })
      }
    }

    // Merge database data with metadata
    const propertyData = {
      ...property,
      metadata: metadata || {},
      // Use metadata images if database images are empty
      images: property.images && property.images.length > 0 
        ? property.images 
        : metadata?.images || [],
      amenities: property.amenities && property.amenities.length > 0
        ? property.amenities
        : metadata?.amenities || []
    }

    logger.info('Property details fetched successfully', { 
      tokenId,
      hasMetadata: !!metadata,
      imageCount: propertyData.images.length 
    })

    return NextResponse.json({
      success: true,
      property: propertyData
    }, {
      headers: getNoCacheHeaders(),
    })

  } catch (error: unknown) {
    logger.error('Error in property details API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch property',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
