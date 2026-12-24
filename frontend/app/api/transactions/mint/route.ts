import { NextRequest, NextResponse } from 'next/server'
import { createWalletClient, http, parseUnits } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arbitrumSepolia } from 'viem/chains'
import { CONTRACTS, PROPERTY_SHARE_1155_ABI } from '@/lib/contracts'
import { logger } from '@/lib/logger'
import { supabaseAdmin } from '@/lib/supabase'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError, handleNotFoundError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - minting is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * POST /api/transactions/mint
 * Mint property shares via relayer (gasless for user)
 * Body: { to: address, tokenId: number, amount: number }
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
    const { to, tokenId, amount } = body

    // Validate inputs
    const validatedTo = validateWalletAddress(to, 'to');
    if (validatedTo instanceof NextResponse) {
      return validatedTo;
    }

    const validatedTokenId = validateNumber(tokenId, 'tokenId', 0);
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId;
    }

    const validatedAmount = validateNumber(amount, 'amount', 1);
    if (validatedAmount instanceof NextResponse) {
      return validatedAmount;
    }

    logger.info('Minting shares via relayer', { to: validatedTo, tokenId: validatedTokenId, amount: validatedAmount })

    // Get relayer private key from env
    const relayerPrivateKey = process.env.RELAYER_PRIVATE_KEY
    if (!relayerPrivateKey) {
      logger.error('Relayer private key not configured')
      return NextResponse.json(
        { error: 'Server configuration error' },
        { status: 500 }
      )
    }

    // Create relayer account and wallet client
    const account = privateKeyToAccount(relayerPrivateKey as `0x${string}`)
    const walletClient = createWalletClient({
      account,
      chain: arbitrumSepolia,
      transport: http(process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL),
    })

    logger.info('Relayer account', { address: account.address })

    // Get property details from database
    const { data: property, error: dbError } = await (supabaseAdmin as any)
      .from('properties')
      .select('*')
      .eq('token_id', validatedTokenId)
      .single()

    if (dbError || !property) {
      logger.error('Property not found in database', dbError, { tokenId: validatedTokenId })
      return handleNotFoundError('Property')
    }

    // Check if property is ACTIVE
    if (property.status !== 'ACTIVE') {
      return handleValidationError('Property is not active for purchase', 'status')
    }

    // Call mintShares on contract
    // Function signature: mintShares(address to, uint256 tokenId, uint256 amount)
    const hash = await walletClient.writeContract({
      address: CONTRACTS.PropertyShare1155,
      abi: PROPERTY_SHARE_1155_ABI,
      functionName: 'mintShares',
      args: [validatedTo as `0x${string}`, BigInt(validatedTokenId), BigInt(validatedAmount)],
    })

    logger.info('Mint transaction sent', { hash, to: validatedTo, tokenId: validatedTokenId, amount: validatedAmount })

    // Update minted_shares in database
    const newMintedShares = (property.minted_shares || 0) + validatedAmount
    const { error: updateError } = await (supabaseAdmin as any)
      .from('properties')
      .update({ 
        minted_shares: newMintedShares,
        updated_at: new Date().toISOString()
      })
      .eq('token_id', validatedTokenId)

    if (updateError) {
      logger.error('Failed to update minted_shares', { error: updateError })
    }

    // Record transaction in database
    try {
      await (supabaseAdmin as any)
        .from('transactions')
        .insert({
          tx_hash: hash,
          type: 'MINT',
          from_wallet: account.address.toLowerCase(),
          to_wallet: validatedTo.toLowerCase(),
          token_id: validatedTokenId,
          amount: validatedAmount,
          price: property.price_per_share,
          timestamp: new Date().toISOString(),
          block_number: 0, // Will be updated by indexer
          status: 'PENDING',
        })
    } catch (txError) {
      logger.error('Failed to record transaction', { error: txError })
    }

    return NextResponse.json({
      success: true,
      txHash: hash,
      to: validatedTo,
      tokenId: validatedTokenId,
      amount: validatedAmount,
      message: 'Shares minted successfully',
    })
  } catch (error: unknown) {
    logger.error('Error minting shares', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to mint shares',
      500,
      sanitizedError,
      'BLOCKCHAIN_ERROR'
    )
  }
}
