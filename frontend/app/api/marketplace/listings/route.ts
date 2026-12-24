import { NextResponse } from 'next/server'
import { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { REVALIDATE_ROUTE_CONFIG, CACHE_TIERS } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { validatePagination } from '@/lib/input-validator'
import { getCachedResponse, setCachedResponse, CACHE_TTL } from '@/lib/api-cache'

// Cache marketplace listings for 15-30 seconds
export const dynamic = REVALIDATE_ROUTE_CONFIG(30).dynamic
export const revalidate = REVALIDATE_ROUTE_CONFIG(30).revalidate
export const fetchCache = REVALIDATE_ROUTE_CONFIG(30).fetchCache

/**
 * GET /api/marketplace/listings
 * Fetch active marketplace listings from database
 */
export async function GET(request: NextRequest) {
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
        { status: 503 }
      )
    }

    // Parse pagination parameters
    const { searchParams } = new URL(request.url)
    let limit: number
    let offset: number
    try {
      const pagination = validatePagination(
        searchParams.get('limit'),
        searchParams.get('offset'),
        20,
        100
      )
      limit = pagination.limit
      offset = pagination.offset
    } catch (error) {
      return createErrorResponse(
        'Invalid pagination parameters',
        400,
        sanitizeError(error),
        'VALIDATION_ERROR'
      )
    }

    // Check cache
    const cacheParams = { limit, offset }
    const cached = getCachedResponse<{ listings: unknown[]; count: number }>(
      '/api/marketplace/listings',
      cacheParams
    )

    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          ...CACHE_TIERS.DYNAMIC,
          'X-Cache': 'HIT',
        },
      })
    }

    logger.info('Fetching marketplace listings', { limit, offset })

    // Fetch active listings with pagination - select only needed fields
    const { data: listings, error: listingsError, count } = await (supabaseAdmin as any)
      .from('marketplace_listings')
      .select('id, listing_id, seller_wallet, token_id, property_name, shares_amount, price_per_share, total_price, status, created_at', { count: 'exact' })
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (listingsError) {
      logger.error('Error fetching listings', { error: listingsError })
      return NextResponse.json(
        { error: 'Failed to fetch listings' },
        { status: 500 }
      )
    }

    logger.info('Fetched listings from database', { count: listings?.length || 0, listings })

    if (!listings || listings.length === 0) {
      logger.info('No active listings found in database')
      return NextResponse.json({
        success: true,
        listings: [],
        count: 0
      })
    }

    // Get unique token IDs
    const tokenIds = [...new Set(listings.map((l: any) => l.token_id).filter((id: any) => id != null))]
    
    logger.info('Fetching properties for token IDs', { tokenIds, count: tokenIds.length })
    
    // Fetch property details for all token IDs (only if we have tokenIds)
    let properties: any[] = []
    if (tokenIds.length > 0) {
      const { data: propertiesData, error: propertiesError } = await (supabaseAdmin as any)
        .from('properties')
        .select('token_id, name, location, images, property_type, status')
        .in('token_id', tokenIds)

      if (propertiesError) {
        logger.error('Error fetching properties', { error: propertiesError })
        // Continue with empty properties array - listings will be filtered out
      } else {
        properties = propertiesData || []
      }
    }

    logger.info('Fetched properties', { count: properties?.length || 0, properties })

    // Create a map of properties by token_id
    const propertiesMap = new Map()
    if (properties) {
      properties.forEach((prop: any) => {
        propertiesMap.set(prop.token_id, prop)
      })
    }

    // Combine listings with property data
    const formattedListings = listings
      .map((listing: any) => {
        const property = propertiesMap.get(listing.token_id)
        
        // Only filter out if property doesn't exist at all
        // Listing visibility depends on listing status (already filtered to ACTIVE), not property status
        if (!property) {
          logger.warn('Listing references non-existent property', { 
            tokenId: listing.token_id, 
            listingId: listing.listing_id 
          })
          return null
        }

        return {
          id: listing.id,
          listingId: listing.listing_id,
          sellerWallet: listing.seller_wallet,
          tokenId: listing.token_id,
          propertyName: listing.property_name,
          sharesAmount: listing.shares_amount,
          pricePerShare: listing.price_per_share,
          totalPrice: listing.total_price,
          status: listing.status,
          createdAt: listing.created_at,
          property: {
            name: property.name,
            location: property.location,
            images: property.images,
            propertyType: property.property_type
          }
        }
      })
      .filter((listing: any) => listing !== null)

    logger.info('Marketplace listings fetched', { count: formattedListings.length, total: count })

    const response = {
      success: true,
      listings: formattedListings,
      count: formattedListings.length,
      total: count || 0,
      limit,
      offset,
      hasMore: (count || 0) > offset + limit,
    }

    // Cache the response
    setCachedResponse(
      '/api/marketplace/listings',
      response,
      CACHE_TTL.DYNAMIC,
      cacheParams
    )

    return NextResponse.json(response, {
      headers: {
        ...CACHE_TIERS.DYNAMIC,
        'X-Cache': 'MISS',
      },
    })

  } catch (error: unknown) {
    logger.error('Error in marketplace listings API', error)
    const sanitizedError = sanitizeError(error)
    return NextResponse.json(
      { 
        success: false,
        error: sanitizedError,
        listings: [],
        count: 0
      },
      { status: 500 }
    )
  }
}
