import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { REVALIDATE_ROUTE_CONFIG, CACHE_TIERS } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { validateWalletAddress } from '@/lib/input-validator'
import { sanitizeError, createErrorResponse, handleDatabaseError } from '@/lib/api-errors'

// Cache user data for 2-5 minutes (changes infrequently)
export const dynamic = REVALIDATE_ROUTE_CONFIG(300).dynamic
export const revalidate = REVALIDATE_ROUTE_CONFIG(300).revalidate
export const fetchCache = REVALIDATE_ROUTE_CONFIG(300).fetchCache

export async function GET(
  request: NextRequest,
  { params }: { params: { wallet: string } }
) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'READ' })
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { 
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          }
        }
      )
    }

    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 503 })
    }

    // Validate wallet address
    const validatedWallet = validateWalletAddress(params.wallet, 'wallet')
    if (validatedWallet instanceof NextResponse) {
      return validatedWallet
    }
    const wallet = validatedWallet

    // Select all fields needed for user lookup including SBT data for KYC status
    const { data, error } = await (supabase as any)
      .from('users')
      .select('wallet_address, name, email, role, kyc_status, sbt_token_id, sbt_metadata_cid, proof_hash, verified_at, created_at, updated_at')
      .eq('wallet_address', wallet)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        // User not found
        return NextResponse.json({ 
          exists: false,
          message: 'User not registered' 
        }, { status: 404 })
      }
      
      return handleDatabaseError(error, 'user fetch')
    }

    return NextResponse.json({ 
      exists: true,
      user: data 
    }, {
      headers: CACHE_TIERS.SEMI_STATIC,
    })
  } catch (error: unknown) {
    logger.error('Error in user fetch API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
