import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - listing creation is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * POST /api/marketplace/create
 * Create a new marketplace listing after blockchain transaction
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
    const {
      listingId,
      sellerWallet,
      tokenId,
      propertyName,
      sharesAmount,
      pricePerShare,
      totalPrice
    } = body

    // Validate required fields
    if (!listingId || typeof listingId !== 'string' || listingId.trim().length === 0) {
      return handleValidationError('listingId is required and must be a non-empty string', 'listingId')
    }

    const validatedSellerWallet = validateWalletAddress(sellerWallet, 'sellerWallet')
    if (validatedSellerWallet instanceof NextResponse) {
      return validatedSellerWallet
    }

    const validatedTokenId = validateNumber(tokenId, 'tokenId', 0)
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId
    }

    const validatedSharesAmount = validateNumber(sharesAmount, 'sharesAmount', 1)
    if (validatedSharesAmount instanceof NextResponse) {
      return validatedSharesAmount
    }

    const validatedPricePerShare = validateNumber(pricePerShare, 'pricePerShare', 0)
    if (validatedPricePerShare instanceof NextResponse) {
      return validatedPricePerShare
    }

    const validatedTotalPrice = totalPrice !== undefined ? validateNumber(totalPrice, 'totalPrice', 0) : undefined
    if (validatedTotalPrice instanceof NextResponse) {
      return validatedTotalPrice
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { status: 503 }
      )
    }

    logger.info('Creating marketplace listing', {
      listingId,
      sellerWallet: validatedSellerWallet,
      tokenId: validatedTokenId,
      sharesAmount: validatedSharesAmount
    })

    // Insert into database
    const { data, error } = await (supabaseAdmin as any)
      .from('marketplace_listings')
      .insert({
        listing_id: listingId,
        seller_wallet: validatedSellerWallet.toLowerCase(),
        token_id: validatedTokenId,
        property_name: propertyName,
        shares_amount: validatedSharesAmount,
        price_per_share: validatedPricePerShare,
        total_price: validatedTotalPrice,
        status: 'ACTIVE'
      })
      .select()
      .single()

    if (error) {
      logger.error('Error creating listing', error)
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to create listing',
        500,
        sanitizedError,
        'DATABASE_ERROR'
      )
    }

    logger.info('Marketplace listing created successfully', { listingId })

    return NextResponse.json({
      success: true,
      listing: data
    })

  } catch (error: unknown) {
    logger.error('Error in create listing API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
