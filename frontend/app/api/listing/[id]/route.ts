import { NextRequest, NextResponse } from 'next/server'
import { CONTRACTS, MARKETPLACE_ABI } from '@/lib/contracts'
import { createPublicClient, http, getAddress } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - listing data is real-time blockchain data
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(),
})

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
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

    // Validate listing ID
    const validatedId = validateNumber(params.id, 'listingId', 0)
    if (validatedId instanceof NextResponse) {
      return validatedId
    }

    const listingId = BigInt(validatedId)

    // Read listing data from contract
    const listing = await publicClient.readContract({
      address: CONTRACTS.Marketplace,
      abi: MARKETPLACE_ABI,
      functionName: 'getListing',
      args: [listingId],
    }) as {
      seller: `0x${string}`
      tokenId: bigint
      amount: bigint
      pricePerShare: bigint
      active: boolean
    }

    // Checksum seller address
    const checksummedSeller = getAddress(listing.seller) as `0x${string}`

    return NextResponse.json({
      seller: checksummedSeller,
      tokenId: listing.tokenId.toString(),
      amount: listing.amount.toString(),
      pricePerShare: listing.pricePerShare.toString(),
      active: listing.active,
    }, {
      headers: getNoCacheHeaders(),
    })
  } catch (error: unknown) {
    logger.error('Error fetching listing', error, { listingId: params.id })
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch listing data',
      500,
      sanitizedError,
      'BLOCKCHAIN_ERROR'
    )
  }
}

