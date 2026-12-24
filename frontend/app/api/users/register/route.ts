import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { authenticateRequest } from '@/lib/auth-middleware'
import { validateWalletAddress, validateEmail, validateString } from '@/lib/input-validator'
import { sanitizeError, createErrorResponse, handleAuthError } from '@/lib/api-errors'

// Disable Next.js caching - registration is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'WRITE' })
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

    // Parse request body first (before authentication to avoid consuming stream twice)
    const body = await request.json()

    // Authentication - verify wallet signature (pass body to avoid re-parsing)
    const authResult = await authenticateRequest(request, true, body)
    if (!authResult.success || !authResult.walletAddress) {
      return handleAuthError(authResult.error || 'Authentication required')
    }

    // Check if Supabase is configured
    if (!supabaseAdmin) {
      logger.warn('Supabase not configured, skipping database save')
      return NextResponse.json({ 
        success: true, 
        message: 'User registered on blockchain (database disabled)' 
      })
    }
    const { walletAddress, role, name, email, businessName } = body

    // Validate required fields
    if (!walletAddress || !role || !name || !email) {
      return createErrorResponse(
        'Missing required fields',
        400,
        'walletAddress, role, name, and email are required',
        'VALIDATION_ERROR'
      )
    }

    // Validate inputs
    let validatedWalletAddress: string
    let validatedEmail: string
    let validatedName: string
    let validatedRole: 'CLIENT' | 'SELLER'

    // Validate wallet address (returns NextResponse on error)
    const walletValidation = validateWalletAddress(walletAddress, 'walletAddress')
    if (walletValidation instanceof NextResponse) {
      return walletValidation
    }
    validatedWalletAddress = walletValidation

    try {
      validatedEmail = validateEmail(email)
      validatedName = validateString(name, 1, 100, 'Name')
      
      // Verify wallet address matches authenticated wallet
      if (authResult.walletAddress.toLowerCase() !== validatedWalletAddress.toLowerCase()) {
        return handleAuthError('Wallet address mismatch. You can only register your own wallet.')
      }

      // Validate role
      if (role !== 'CLIENT' && role !== 'SELLER') {
        throw new Error('Invalid role. Must be CLIENT or SELLER')
      }
      validatedRole = role as 'CLIENT' | 'SELLER'
    } catch (error) {
      return createErrorResponse(
        'Validation error',
        400,
        sanitizeError(error),
        'VALIDATION_ERROR'
      )
    }

    // Check if user already exists
    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('wallet_address')
      .eq('wallet_address', validatedWalletAddress)
      .single()

    if (existingUser) {
      return createErrorResponse(
        'User already registered',
        409,
        undefined,
        'DUPLICATE'
      )
    }

    // Insert new user
    const { data, error } = await (supabaseAdmin as any)
      .from('users')
      .insert([{
        wallet_address: validatedWalletAddress,
        role: validatedRole,
        kyc_status: 'NONE',
        name: validatedName,
        email: validatedEmail,
        business_name: businessName ? validateString(businessName, 1, 200, 'Business name') : null,
      }])
      .select()
      .single()

    if (error) {
      logger.error('Error inserting user', error, { walletAddress: validatedWalletAddress })
      return createErrorResponse(
        'Failed to register user',
        500,
        sanitizeError(error),
        'DATABASE_ERROR'
      )
    }

    logger.info('User registered in database', { 
      walletAddress: validatedWalletAddress,
      role: validatedRole 
    })

    return NextResponse.json(data)
  } catch (error: unknown) {
    logger.error('Error in user registration API', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Internal server error',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
