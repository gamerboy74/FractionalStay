import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { sanitizeError, createErrorResponse, handleValidationError, handleNotFoundError } from '@/lib/api-errors'
import { validateWalletAddress, validateNumber } from '@/lib/input-validator'

// Disable Next.js caching - portfolio sync is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * POST /api/portfolio/sync
 * Sync user's portfolio shares with blockchain data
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
    const { wallet, tokenId, shares } = body

    // Validate inputs
    const validatedWallet = validateWalletAddress(wallet, 'wallet');
    if (validatedWallet instanceof NextResponse) {
      return validatedWallet;
    }

    const validatedTokenId = validateNumber(tokenId, 'tokenId', 0);
    if (validatedTokenId instanceof NextResponse) {
      return validatedTokenId;
    }

    const validatedShares = validateNumber(shares, 'shares', 0);
    if (validatedShares instanceof NextResponse) {
      return validatedShares;
    }

    const normalizedWallet = validatedWallet.toLowerCase()

      logger.info('Syncing portfolio shares', { 
      wallet: normalizedWallet, 
      tokenId: validatedTokenId, 
      shares: validatedShares 
    })

    // Check if portfolio entry exists
    const { data: existing } = await (supabaseAdmin as any)
      .from('user_portfolios')
      .select('*')
      .eq('user_wallet', normalizedWallet)
      .eq('token_id', validatedTokenId)
      .single()

    if (existing) {
      // Get property price to calculate total_invested
      const { data: property } = await (supabaseAdmin as any)
        .from('properties')
        .select('price_per_share')
        .eq('token_id', validatedTokenId)
        .single()

      const totalInvested = property 
        ? (parseFloat(property.price_per_share) * shares).toFixed(2)
        : existing.total_invested

      // Update existing entry with shares and recalculated investment
      const { error: updateError } = await (supabaseAdmin as any)
        .from('user_portfolios')
        .update({
          shares_owned: validatedShares,
          total_invested: totalInvested,
          last_updated: new Date().toISOString()
        })
        .eq('user_wallet', normalizedWallet)
        .eq('token_id', validatedTokenId)

      if (updateError) {
        logger.error('Error updating portfolio', updateError)
        throw updateError
      }

      logger.info('Portfolio updated successfully', { 
        wallet: normalizedWallet, 
        tokenId: validatedTokenId, 
        shares: validatedShares,
        totalInvested 
      })

      return NextResponse.json({ 
        success: true, 
        message: 'Portfolio synced successfully',
        shares: validatedShares,
        totalInvested 
      })
    } else {
      // Portfolio entry doesn't exist - this might happen if database was cleared
      // We should create it, but we need property info
      const { data: property } = await (supabaseAdmin as any)
        .from('properties')
        .select('name, price_per_share')
        .eq('token_id', validatedTokenId)
        .single()

      if (!property) {
        return handleNotFoundError('Property')
      }

      const totalInvested = (parseFloat(property.price_per_share) * validatedShares).toFixed(2)

      const { error: insertError } = await (supabaseAdmin as any)
        .from('user_portfolios')
        .insert({
          user_wallet: normalizedWallet,
          token_id: validatedTokenId,
          property_name: property.name,
          shares_owned: validatedShares,
          total_invested: totalInvested,
          last_updated: new Date().toISOString()
        })

      if (insertError) {
        logger.error('Error creating portfolio entry', insertError)
        throw insertError
      }

      logger.info('Portfolio entry created successfully', { 
        wallet: normalizedWallet, 
        tokenId: validatedTokenId, 
        shares: validatedShares 
      })

      return NextResponse.json({ 
        success: true, 
        message: 'Portfolio entry created',
        shares: validatedShares 
      })
    }

  } catch (error: unknown) {
    logger.error('Error syncing portfolio', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to sync portfolio',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
