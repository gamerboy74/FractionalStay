import { NextRequest, NextResponse } from 'next/server'
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from '@/lib/contracts'
import { createPublicClient, http, getAddress, isAddress } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - balance is real-time blockchain data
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

    // Validate token ID
    const validatedTokenId = validateNumber(params.id, 'tokenId', 0)
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId
    }

    const tokenId = BigInt(validatedTokenId)
    const { searchParams } = new URL(request.url)
    const address = searchParams.get('address')

    if (!address) {
      return handleValidationError('Address parameter is required', 'address')
    }

    // Validate wallet address
    const validatedAddressResult = validateWalletAddress(address, 'address')
    if (validatedAddressResult instanceof NextResponse) {
      return validatedAddressResult
    }
    const validatedAddress = validatedAddressResult

    const checksummedAddress = getAddress(validatedAddress) as `0x${string}`

    // Read balance from contract
    const balance = await publicClient.readContract({
      address: CONTRACTS.PropertyShare1155,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: 'balanceOf',
      args: [checksummedAddress, tokenId],
    }) as bigint

    return NextResponse.json(balance.toString(), {
      headers: getNoCacheHeaders(),
    })
  } catch (error: unknown) {
    logger.error('Error fetching balance', error, { 
      tokenId: params.id, 
      address: request.nextUrl.searchParams.get('address') 
    })
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch balance',
      500,
      sanitizedError,
      'BLOCKCHAIN_ERROR'
    )
  }
}

