import { NextRequest, NextResponse } from 'next/server'
import { createPublicClient, http, getAddress } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { CONTRACTS, MARKETPLACE_ABI } from '@/lib/contracts'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'

// Disable Next.js caching - sync is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(),
})

interface SyncStats {
  total: number
  active: number
  synced: number
  created: number
  updated: number
  skipped: number
  errors: number
  errorDetails: Array<{ listingId: number; error: string }>
}

/**
 * POST /api/marketplace/sync-all
 * Sync all active listings from blockchain contract to database
 * Useful for recovering listings that were created on-chain but failed to sync
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting - more lenient for admin operations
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

    if (!supabaseAdmin) {
      return createErrorResponse('Database not configured', 503, undefined, 'CONFIG_ERROR')
    }

    logger.info('Starting sync of all listings from blockchain')

    const stats: SyncStats = {
      total: 0,
      active: 0,
      synced: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      errorDetails: [],
    }

    // Get total listing count from contract
    const listingCount = await publicClient.readContract({
      address: CONTRACTS.Marketplace,
      abi: MARKETPLACE_ABI,
      functionName: 'listingCount',
    })

    stats.total = Number(listingCount)
    logger.info('Fetched listing count from contract', { total: stats.total })

    if (stats.total === 0) {
      return NextResponse.json({
        success: true,
        message: 'No listings found on-chain',
        stats,
      })
    }

    // Sync each listing
    for (let listingId = 1; listingId <= stats.total; listingId++) {
      try {
        // Get listing from blockchain
        const listing = await publicClient.readContract({
          address: CONTRACTS.Marketplace,
          abi: MARKETPLACE_ABI,
          functionName: 'getListing',
          args: [BigInt(listingId)],
        }) as {
          seller: `0x${string}`
          tokenId: bigint
          amount: bigint
          pricePerShare: bigint
          active: boolean
        }

        // Only sync active listings
        if (!listing.active) {
          stats.skipped++
          continue
        }

        stats.active++

        // Get property info from database
        const { data: property } = await (supabaseAdmin as any)
          .from('properties')
          .select('name, location, images, property_type')
          .eq('token_id', Number(listing.tokenId))
          .single()

        const propertyName = property?.name || `Property #${listing.tokenId}`
        const pricePerShareUsdc = Number(listing.pricePerShare) / 1e6
        const totalPrice = pricePerShareUsdc * Number(listing.amount)

        // Check if listing already exists
        const { data: existingListing } = await (supabaseAdmin as any)
          .from('marketplace_listings')
          .select('*')
          .eq('listing_id', listingId)
          .single()

        const listingData = {
          listing_id: listingId,
          seller_wallet: getAddress(listing.seller).toLowerCase(),
          token_id: Number(listing.tokenId),
          property_name: propertyName,
          shares_amount: Number(listing.amount),
          price_per_share: pricePerShareUsdc.toString(),
          total_price: totalPrice.toString(),
          status: 'ACTIVE',
        }

        if (existingListing) {
          // Update existing listing
          const { error: updateError } = await (supabaseAdmin as any)
            .from('marketplace_listings')
            .update(listingData)
            .eq('listing_id', listingId)

          if (updateError) {
            throw new Error(`Update failed: ${updateError.message}`)
          }

          stats.updated++
          stats.synced++
        } else {
          // Create new listing
          const { error: createError } = await (supabaseAdmin as any)
            .from('marketplace_listings')
            .insert(listingData)

          if (createError) {
            throw new Error(`Insert failed: ${createError.message}`)
          }

          stats.created++
          stats.synced++
        }

        logger.debug('Synced listing', { listingId, created: !existingListing })
      } catch (error: any) {
        stats.errors++
        const errorMessage = error.message || String(error)
        stats.errorDetails.push({ listingId, error: errorMessage })

        // Check if it's a "listing doesn't exist" error
        if (errorMessage.includes('execution reverted') || errorMessage.includes('not found')) {
          stats.skipped++
          logger.debug('Listing not found on-chain (may have been cancelled)', { listingId })
          continue
        }

        logger.error('Error syncing listing', { listingId, error: errorMessage })
      }
    }

    logger.info('Sync completed', stats)

    return NextResponse.json({
      success: true,
      message: `Synced ${stats.synced} listings (${stats.created} created, ${stats.updated} updated)`,
      stats,
    })

  } catch (error: unknown) {
    logger.error('Error syncing all listings from blockchain', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}

