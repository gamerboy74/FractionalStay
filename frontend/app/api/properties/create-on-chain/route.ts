import { NextRequest, NextResponse } from 'next/server'
import { createPublicClient, createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arbitrumSepolia } from 'viem/chains'
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from '@/lib/contracts'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - property creation is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

// Lazy initialization to avoid build-time errors when env vars are missing
function getAccount() {
  const privateKey = process.env.RELAYER_PRIVATE_KEY
  if (!privateKey) {
    throw new Error('RELAYER_PRIVATE_KEY environment variable is not set')
  }
  return privateKeyToAccount(privateKey as `0x${string}`)
}

function getPublicClient() {
  const rpcUrl = process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL
  if (!rpcUrl) {
    throw new Error('NEXT_PUBLIC_ARBITRUM_RPC_URL environment variable is not set')
  }
  return createPublicClient({
    chain: arbitrumSepolia,
    transport: http(rpcUrl)
  })
}

function getWalletClient() {
  const rpcUrl = process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL
  if (!rpcUrl) {
    throw new Error('NEXT_PUBLIC_ARBITRUM_RPC_URL environment variable is not set')
  }
  return createWalletClient({
    account: getAccount(),
    chain: arbitrumSepolia,
    transport: http(rpcUrl)
  })
}

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(req, { routeType: 'WRITE' });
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

    const body = await req.json()
    const { 
      name, 
      location, 
      totalShares, 
      pricePerShare, 
      metadataUri, 
      sellerAddress 
    } = body

    // Validate required fields
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return handleValidationError('name is required and must be a non-empty string', 'name')
    }

    if (!location || typeof location !== 'string' || location.trim().length === 0) {
      return handleValidationError('location is required and must be a non-empty string', 'location')
    }

    const validatedTotalShares = validateNumber(totalShares, 'totalShares', 1);
    if (validatedTotalShares instanceof NextResponse) {
      return validatedTotalShares;
    }

    const validatedPricePerShare = validateNumber(pricePerShare, 'pricePerShare', 0);
    if (validatedPricePerShare instanceof NextResponse) {
      return validatedPricePerShare;
    }

    const validatedSellerAddress = validateWalletAddress(sellerAddress, 'sellerAddress');
    if (validatedSellerAddress instanceof NextResponse) {
      return validatedSellerAddress;
    }

    // Call createProperty as contract owner (relayer)
    const walletClient = getWalletClient()
    const hash = await walletClient.writeContract({
      address: CONTRACTS.PropertyShare1155,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: 'createProperty',
      args: [
        name,
        location,
        BigInt(validatedTotalShares),
        BigInt(validatedPricePerShare), // Already in USDC format (6 decimals)
        metadataUri || 'ipfs://default',
        validatedSellerAddress as `0x${string}`,
        BigInt(0) // No initial mint
      ]
    })

    logger.info('Property creation transaction sent', { hash, name, location, sellerAddress: validatedSellerAddress })

    // Wait for transaction confirmation
    const publicClient = getPublicClient()
    const receipt = await publicClient.waitForTransactionReceipt({ hash })

    logger.info('Property created on-chain successfully', { hash, blockNumber: receipt.blockNumber })

    return NextResponse.json({
      success: true,
      transactionHash: hash,
      receipt
    })
  } catch (error: unknown) {
    logger.error('Create property on-chain error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to create property on blockchain',
      500,
      sanitizedError,
      'BLOCKCHAIN_ERROR'
    )
  }
}
