import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { createPublicClient, http, decodeEventLog } from 'viem'
import { arbitrumSepolia } from 'viem/chains'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - transaction logging is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

const publicClient = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL!)
})

const sharesPurchasedAbi = [
  {
    type: 'event',
    name: 'SharesPurchased',
    inputs: [
      { name: 'tokenId', indexed: true, type: 'uint256' },
      { name: 'buyer', indexed: true, type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'totalPrice', type: 'uint256' }
    ]
  }
] as const

/**
 * POST /api/transactions/log
 * Log a transaction to database after blockchain confirmation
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

    if (!supabaseAdmin) {
      logger.warn('Transaction log attempted but Supabase not configured')
      return NextResponse.json(
        { message: 'Database not configured - transaction on blockchain only' },
        { status: 200 }
      )
    }

    const body = await request.json()
    
    const {
      transaction_hash,
      from_address,
      to_address,
      property_token_id,
      amount,
      share_quantity,
      transaction_type,
      block_number,
      gas_used,
      gas_price
    } = body

    // Validate required fields
    if (!transaction_hash || typeof transaction_hash !== 'string' || transaction_hash.trim().length === 0) {
      return handleValidationError('transaction_hash is required and must be a non-empty string', 'transaction_hash')
    }

    const validatedFrom = validateWalletAddress(from_address, 'from_address');
    if (validatedFrom instanceof NextResponse) {
      return validatedFrom;
    }

    if (!transaction_type || typeof transaction_type !== 'string' || transaction_type.trim().length === 0) {
      return handleValidationError('transaction_type is required and must be a non-empty string', 'transaction_type')
    }

    // Normalize addresses
    const normalizedFrom = validatedFrom.toLowerCase()
    let validatedTo: string | undefined
    if (to_address) {
      const toValidation = validateWalletAddress(to_address, 'to_address')
      if (toValidation instanceof NextResponse) {
        return toValidation
      }
      validatedTo = toValidation.toLowerCase()
    }

    // Validate optional numeric fields
    const validatedTokenId = property_token_id !== undefined ? validateNumber(property_token_id, 'property_token_id', 0) : undefined
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId
    }

    const validatedShareQuantity = share_quantity !== undefined ? validateNumber(share_quantity, 'share_quantity', 0) : undefined
    if (validatedShareQuantity instanceof NextResponse) {
      return validatedShareQuantity
    }

    // Verify transaction on-chain
    try {
      const receipt = await publicClient.getTransactionReceipt({ 
        hash: transaction_hash as `0x${string}` 
      })
      
      if (!receipt || receipt.status !== 'success') {
        return handleValidationError('Transaction not successful on blockchain', 'transaction_hash')
      }

      if (receipt.from.toLowerCase() !== normalizedFrom) {
        return handleValidationError('Transaction from address mismatch', 'from_address')
      }

      if (validatedTo && receipt.to?.toLowerCase() !== validatedTo) {
        return handleValidationError('Transaction to address mismatch', 'to_address')
      }

      // Verify SharesPurchased event
      let foundEvent = false
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: sharesPurchasedAbi,
            data: log.data,
            topics: log.topics
          })
          if (decoded.eventName === 'SharesPurchased' &&
              validatedTokenId !== undefined &&
              decoded.args.tokenId === BigInt(validatedTokenId) &&
              decoded.args.buyer.toLowerCase() === normalizedFrom &&
              validatedShareQuantity !== undefined &&
              decoded.args.amount === BigInt(validatedShareQuantity)) {
            foundEvent = true
            break
          }
        } catch (error) {
          // Ignore logs that don't match
        }
      }
      if (!foundEvent) {
        return handleValidationError('SharesPurchased event not found or parameters mismatch', 'transaction_hash')
      }
    } catch (error: unknown) {
      logger.error('Failed to verify transaction on-chain', error, { transaction_hash })
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to verify transaction on blockchain',
        500,
        sanitizedError,
        'BLOCKCHAIN_ERROR'
      )
    }

    // Check if transaction already logged
    const { data: existing } = await (supabaseAdmin as any)
      .from('transactions')
      .select('id')
      .eq('tx_hash', transaction_hash)
      .maybeSingle()

    if (existing) {
      logger.debug('Transaction already logged', { transaction_hash })
      return NextResponse.json({ 
        success: true,
        message: 'Transaction already exists',
        transaction: existing 
      })
    }

    // Insert transaction - using correct schema column names
    const { data, error } = await (supabaseAdmin as any)
      .from('transactions')
      .insert([{
        tx_hash: transaction_hash,
        type: 'PURCHASE', // Must match enum: MINT, TRANSFER, PURCHASE, RENT_DEPOSIT, CLAIM
        from_wallet: normalizedFrom,
        to_wallet: validatedTo || normalizedFrom,
        token_id: validatedTokenId || 0,
        amount: validatedShareQuantity || 0, // Number of shares
        price: amount ? parseFloat(amount) / 1e6 : 0, // Price in USDC (convert from wei)
        timestamp: new Date().toISOString(),
        block_number: block_number ? Number(block_number) : 0,
        status: 'SUCCESS' // Must match enum: PENDING, SUCCESS, FAILED
      }])
      .select()
      .single()

    if (error) {
      logger.error('Failed to log transaction', { error, transaction_hash })
      throw error
    }

    logger.info('Transaction logged', { 
      transaction_hash,
      type: 'PURCHASE',
      from: normalizedFrom 
    })

    // Update user portfolio if property purchase
    if ((transaction_type === 'SHARE_PURCHASE' || transaction_type === 'PURCHASE') && validatedTokenId && validatedShareQuantity) {
      await updateUserPortfolio(
        normalizedFrom,
        validatedTokenId.toString(),
        validatedShareQuantity
      )
    }

    return NextResponse.json({ 
      success: true,
      transaction: data 
    })

  } catch (error: unknown) {
    logger.error('Error in transaction log API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to log transaction',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}

/**
 * Helper: Update user portfolio after share purchase
 */
async function updateUserPortfolio(
  userAddress: string,
  tokenId: string,
  shareQuantity: number
) {
  try {
    if (!supabaseAdmin) return
    logger.info('updateUserPortfolio called', { userAddress, tokenId, shareQuantity })
    // Check if user already has this property in portfolio
    const { data: existing } = await (supabaseAdmin as any)
      .from('user_portfolios')
      .select('*')
      .eq('user_wallet', userAddress)
      .eq('token_id', tokenId)
      .single()

    // Get property details
    const { data: property } = await (supabaseAdmin as any)
      .from('properties')
      .select('price_per_share, name')
      .eq('token_id', tokenId)
      .single()

    const pricePerShare = parseFloat(property?.price_per_share || '0')
    const purchaseAmount = pricePerShare * shareQuantity

    // Prevent double-counting: only update if shareQuantity > 0 and not already included
    if (existing) {
      logger.info('Existing portfolio before update', { existing })
      // Only update if this transaction is new (could add more checks if needed)
      await (supabaseAdmin as any)
        .from('user_portfolios')
        .update({
          shares_owned: Number(existing.shares_owned) + Number(shareQuantity),
          total_invested: (parseFloat(existing.total_invested) + purchaseAmount).toString(),
          last_updated: new Date().toISOString()
        })
        .eq('id', existing.id)
      logger.info('Portfolio updated', { userAddress, tokenId, newShares: shareQuantity, newTotal: Number(existing.shares_owned) + Number(shareQuantity) })
    } else {
      await (supabaseAdmin as any)
        .from('user_portfolios')
        .insert([{
          user_wallet: userAddress,
          token_id: tokenId,
          property_name: property?.name || `Property #${tokenId}`,
          shares_owned: shareQuantity,
          total_invested: purchaseAmount.toString()
        }])
      logger.info('Portfolio entry created', { userAddress, tokenId, shares: shareQuantity })
    }
  } catch (error) {
    logger.error('Error updating portfolio', { error, userAddress, tokenId, shareQuantity })
  }
}
