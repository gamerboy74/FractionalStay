/**
 * Batch Properties Endpoint
 * Fetches multiple properties by token IDs in a single request
 * Reduces round trips from N to 1
 */

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { getCachedResponse, setCachedResponse, CACHE_TTL } from '@/lib/api-cache'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * POST /api/properties/batch
 * Fetch multiple properties by token IDs
 * Body: { tokenIds: number[] }
 */
export async function POST(request: NextRequest) {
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
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          },
        }
      )
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { status: 503 }
      )
    }

    const body = await request.json()
    const { tokenIds } = body

    // Validate input
    if (!Array.isArray(tokenIds) || tokenIds.length === 0) {
      return createErrorResponse(
        'Invalid request: tokenIds must be a non-empty array',
        400,
        'tokenIds is required and must be an array',
        'VALIDATION_ERROR'
      )
    }

    // Validate token IDs are numbers
    const validatedTokenIds = tokenIds
      .map((id: unknown) => {
        const num = typeof id === 'string' ? parseInt(id, 10) : Number(id)
        return isNaN(num) ? null : num
      })
      .filter((id): id is number => id !== null && id > 0)

    if (validatedTokenIds.length === 0) {
      return createErrorResponse(
        'Invalid request: no valid token IDs provided',
        400,
        'All tokenIds must be positive numbers',
        'VALIDATION_ERROR'
      )
    }

    // Limit batch size to prevent abuse
    const MAX_BATCH_SIZE = 50
    const limitedTokenIds = validatedTokenIds.slice(0, MAX_BATCH_SIZE)

    // Check cache
    const cacheKey = limitedTokenIds.sort((a, b) => a - b).join(',')
    const cached = getCachedResponse<{ properties: unknown[] }>(
      '/api/properties/batch',
      { tokenIds: cacheKey }
    )

    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
        },
      })
    }

    logger.debug('Batch fetching properties', {
      count: limitedTokenIds.length,
      tokenIds: limitedTokenIds,
    })

    // Fetch properties in batch using IN clause
    const { data: properties, error } = await (supabaseAdmin as any)
      .from('properties')
      .select(
        'token_id, name, location, property_type, status, seller_wallet, total_shares, price_per_share, images, description, created_at, updated_at'
      )
      .in('token_id', limitedTokenIds)

    if (error) {
      logger.error('Error batch fetching properties', { error })
      throw error
    }

    // Batch fetch portfolio stats for all properties
    const portfolioStats: Record<number, { investorCount: number; sharesSold: number }> = {}

    if (limitedTokenIds.length > 0) {
      const { data: allPortfolios } = await (supabaseAdmin as any)
        .from('user_portfolios')
        .select('token_id, user_wallet, shares_owned')
        .in('token_id', limitedTokenIds)
        .gt('shares_owned', 0)

      if (allPortfolios) {
        const statsByToken: Record<number, { investors: Set<string>; totalShares: number }> = {}

        allPortfolios.forEach((portfolio: any) => {
          const tokenId = portfolio.token_id
          if (!statsByToken[tokenId]) {
            statsByToken[tokenId] = { investors: new Set(), totalShares: 0 }
          }
          statsByToken[tokenId].investors.add(portfolio.user_wallet)
          statsByToken[tokenId].totalShares += Number(portfolio.shares_owned) || 0
        })

        Object.keys(statsByToken).forEach((tokenIdStr) => {
          const tokenId = Number(tokenIdStr)
          portfolioStats[tokenId] = {
            investorCount: statsByToken[tokenId].investors.size,
            sharesSold: statsByToken[tokenId].totalShares,
          }
        })
      }
    }

    // Enrich properties with stats
    const enrichedProperties = (properties || []).map((property: any) => {
      const tokenId = property.token_id
      const stats = portfolioStats[tokenId] || { investorCount: 0, sharesSold: 0 }

      return {
        ...property,
        investor_count: stats.investorCount,
        shares_sold: stats.sharesSold,
        minted_shares: stats.sharesSold,
      }
    })

    const response = {
      properties: enrichedProperties,
      count: enrichedProperties.length,
    }

    // Cache the response
    setCachedResponse(
      '/api/properties/batch',
      response,
      CACHE_TTL.STATIC,
      { tokenIds: cacheKey }
    )

    logger.info('Batch properties fetched', {
      requested: limitedTokenIds.length,
      returned: enrichedProperties.length,
    })

    return NextResponse.json(response, {
      headers: {
        'X-Cache': 'MISS',
      },
    })
  } catch (error: unknown) {
    logger.error('Error in batch properties endpoint', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to batch fetch properties',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}


