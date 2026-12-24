import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { REVALIDATE_ROUTE_CONFIG, CACHE_TIERS } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { validatePagination, validatePropertyType, validatePropertyStatus, validateWalletAddress } from '@/lib/input-validator'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { getCachedResponse, setCachedResponse, CACHE_TTL } from '@/lib/api-cache'

// Cache properties list for 30-60 seconds
export const dynamic = REVALIDATE_ROUTE_CONFIG(60).dynamic
export const revalidate = REVALIDATE_ROUTE_CONFIG(60).revalidate
export const fetchCache = REVALIDATE_ROUTE_CONFIG(60).fetchCache

/**
 * GET /api/properties/list
 * Fetch all properties with optional filters
 * Query params: ?owner=0x... &property_type=APARTMENT &status=ACTIVE &limit=10 &offset=0
 */
export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url)
    
    // Validate and parse query parameters
    let owner: string | undefined
    const ownerParam = searchParams.get('owner')
    if (ownerParam) {
      const ownerValidation = validateWalletAddress(ownerParam, 'owner')
      if (ownerValidation instanceof NextResponse) {
        return ownerValidation
      }
      owner = ownerValidation
    }

    let propertyType: string | undefined
    const propertyTypeParam = searchParams.get('property_type')
    if (propertyTypeParam) {
      try {
        propertyType = validatePropertyType(propertyTypeParam)
      } catch (error) {
        return createErrorResponse(
          'Invalid property type',
          400,
          sanitizeError(error),
          'VALIDATION_ERROR'
        )
      }
    }

    let status: string | undefined
    const statusParam = searchParams.get('status')
    if (statusParam) {
      try {
        status = validatePropertyStatus(statusParam)
      } catch (error) {
        return createErrorResponse(
          'Invalid status',
          400,
          sanitizeError(error),
          'VALIDATION_ERROR'
        )
      }
    }

    // Validate pagination parameters
    let limit: number
    let offset: number
    try {
      const pagination = validatePagination(
        searchParams.get('limit'),
        searchParams.get('offset'),
        50,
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
    const cacheParams = { owner, propertyType, status, limit, offset }
    const cached = getCachedResponse<{ properties: unknown[]; total: number }>(
      '/api/properties/list',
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

    // Select only needed fields for better performance
    // Include minted_shares if it exists in the schema
    let query = (supabaseAdmin as any)
      .from('properties')
      .select('token_id, name, location, property_type, status, seller_wallet, total_shares, price_per_share, images, description, created_at, updated_at', { count: 'exact' })

    // Apply filters
    if (owner) {
      query = query.eq('seller_wallet', owner)
    }
    if (propertyType) {
      query = query.eq('property_type', propertyType)
    }
    if (status) {
      query = query.eq('status', status.toUpperCase())
    }

    // Pagination
    query = query
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false })

    const { data, error, count } = await query

    if (error) {
      throw error
    }

    // Batch fetch investor counts, shares sold, and marketplace listings in parallel
    const tokenIds = (data || []).map((p: any) => p.token_id)
    
    let portfolioStats: Record<number, { investorCount: number; sharesSold: number }> = {}
    let marketplaceListingsByToken: Record<number, number> = {}
    
    if (tokenIds.length > 0) {
      // Parallelize portfolio and marketplace queries
      const [portfoliosResult, listingsResult] = await Promise.allSettled([
        // Get all portfolio data for these token IDs in one query
        (supabaseAdmin as any)
          .from('user_portfolios')
          .select('token_id, user_wallet, shares_owned')
          .in('token_id', tokenIds)
          .gt('shares_owned', 0),
        
        // Batch fetch marketplace listings summary for all properties
        (supabaseAdmin as any)
          .from('marketplace_listings')
          .select('token_id')
          .in('token_id', tokenIds)
          .eq('status', 'ACTIVE'),
      ])

      // Process portfolio stats
      if (portfoliosResult.status === 'fulfilled' && portfoliosResult.value.data) {
        const allPortfolios = portfoliosResult.value.data
        const statsByToken: Record<number, { investors: Set<string>; totalShares: number }> = {}
        
        allPortfolios.forEach((portfolio: any) => {
          const tokenId = portfolio.token_id
          if (!statsByToken[tokenId]) {
            statsByToken[tokenId] = { investors: new Set(), totalShares: 0 }
          }
          statsByToken[tokenId].investors.add(portfolio.user_wallet)
          statsByToken[tokenId].totalShares += Number(portfolio.shares_owned) || 0
        })

        // Convert to final format
        Object.keys(statsByToken).forEach(tokenIdStr => {
          const tokenId = Number(tokenIdStr)
          portfolioStats[tokenId] = {
            investorCount: statsByToken[tokenId].investors.size,
            sharesSold: statsByToken[tokenId].totalShares
          }
        })
      } else if (portfoliosResult.status === 'rejected') {
        logger.warn('Could not fetch portfolio stats', { error: portfoliosResult.reason })
      }

      // Process marketplace listings
      if (listingsResult.status === 'fulfilled' && listingsResult.value.data) {
        const listingsData = listingsResult.value.data
        listingsData.forEach((listing: any) => {
          const tokenId = listing.token_id
          marketplaceListingsByToken[tokenId] = (marketplaceListingsByToken[tokenId] || 0) + 1
        })
      } else if (listingsResult.status === 'rejected') {
        logger.warn('Could not fetch marketplace listings summary', { error: listingsResult.reason })
      }
    }

    // Enrich properties with investor count, shares sold, and marketplace listings count
    const enrichedProperties = (data || []).map((property: any) => {
      const tokenId = property.token_id
      const stats = portfolioStats[tokenId] || { investorCount: 0, sharesSold: 0 }
      
      return {
        ...property,
        investor_count: stats.investorCount,
        shares_sold: stats.sharesSold,
        minted_shares: stats.sharesSold, // Alias for compatibility
        marketplace_listings_count: marketplaceListingsByToken[tokenId] || 0,
      }
    })

    logger.debug('Properties listed', { 
      count: enrichedProperties?.length, 
      total: count,
      filters: { owner, propertyType, status }
    })

    const response = {
      properties: enrichedProperties || [],
      total: count || 0,
      limit,
      offset
    }

    // Cache the response
    setCachedResponse(
      '/api/properties/list',
      response,
      CACHE_TTL.STATIC,
      cacheParams
    )

    return NextResponse.json(response, {
      headers: {
        ...CACHE_TIERS.DYNAMIC,
        'X-Cache': 'MISS',
      },
    })

  } catch (error: unknown) {
    logger.error('Error listing properties', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to list properties',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
