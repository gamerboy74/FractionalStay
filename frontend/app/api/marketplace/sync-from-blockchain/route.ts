import { NextRequest, NextResponse } from 'next/server'
import { createPublicClient, http, getAddress } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { CONTRACTS, MARKETPLACE_ABI } from '@/lib/contracts'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - sync is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(),
})

/**
 * POST /api/marketplace/sync-from-blockchain
 * Sync listing data from blockchain to database
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'WRITE' });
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
    const { listingId } = body

    // Validate listing ID
    const validatedListingId = validateNumber(listingId, 'listingId', 0);
    if (validatedListingId instanceof NextResponse) {
      return validatedListingId;
    }

    if (!supabaseAdmin) {
      return createErrorResponse('Database not configured', 503, undefined, 'CONFIG_ERROR')
    }

    logger.info('Syncing listing from blockchain', { listingId: validatedListingId })

    // Read listing from blockchain
    const listing = await publicClient.readContract({
      address: CONTRACTS.Marketplace,
      abi: MARKETPLACE_ABI,
      functionName: 'getListing',
      args: [BigInt(validatedListingId)],
    }) as {
      seller: `0x${string}`
      tokenId: bigint
      amount: bigint
      pricePerShare: bigint
      active: boolean
    }

    if (!listing.active) {
      return handleValidationError('Listing is not active on-chain', 'listingId')
    }

    logger.info('Listing data from blockchain', {
      listingId: validatedListingId,
      seller: listing.seller,
      tokenId: listing.tokenId.toString(),
      amount: listing.amount.toString(),
      pricePerShare: listing.pricePerShare.toString(),
    })

    // Get property info from database
    const { data: property } = await (supabaseAdmin as any)
      .from('properties')
      .select('name, location, images, property_type')
      .eq('token_id', Number(listing.tokenId))
      .single()

    const propertyName = property?.name || `Property #${listing.tokenId}`
    const pricePerShareUsdc = Number(listing.pricePerShare) / 1e6
    const totalPrice = pricePerShareUsdc * Number(listing.amount)

    const listingData = {
      listing_id: validatedListingId,
      seller_wallet: getAddress(listing.seller).toLowerCase(),
      token_id: Number(listing.tokenId),
      property_name: propertyName,
      shares_amount: Number(listing.amount),
      price_per_share: pricePerShareUsdc.toString(),
      total_price: totalPrice.toString(),
      status: 'ACTIVE',
    }

    // Check if listing already exists
    const { data: existingListing } = await (supabaseAdmin as any)
      .from('marketplace_listings')
      .select('*')
      .eq('listing_id', validatedListingId)
      .single()

    let result
    if (existingListing) {
      // Update existing listing
      logger.info('Updating existing listing', { listingId: validatedListingId })
      const { data, error } = await (supabaseAdmin as any)
        .from('marketplace_listings')
        .update(listingData)
        .eq('listing_id', validatedListingId)
        .select()
        .single()

      if (error) {
        logger.error('Error updating listing', error)
        const sanitizedError = sanitizeError(error)
        return createErrorResponse(
          'Failed to update listing',
          500,
          sanitizedError,
          'DATABASE_ERROR'
        )
      }
      result = data
    } else {
      // Create new listing
      logger.info('Creating new listing', { listingId: validatedListingId })
      const { data, error } = await (supabaseAdmin as any)
        .from('marketplace_listings')
        .insert(listingData)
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
      result = data
    }

    logger.info('Listing synced successfully', { listingId: validatedListingId })

    return NextResponse.json({
      success: true,
      listing: result,
      source: 'blockchain'
    })

  } catch (error: unknown) {
    logger.error('Error syncing listing from blockchain', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}

