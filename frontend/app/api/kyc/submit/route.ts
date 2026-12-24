import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse, handleValidationError } from '@/lib/api-errors'
import { validateWalletAddress } from '@/lib/input-validator'

// Disable Next.js caching - KYC submission is a write operation
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

// Submit KYC documents
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, { routeType: 'WRITE' })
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
      )
    }

    const body = await request.json()
    const {
      wallet_address,
      full_name,
      date_of_birth,
      nationality,
      address,
      city,
      state,
      pincode,
      id_type,
      id_number,
      address_proof_type,
      document_hash,
      status = 'PENDING'
    } = body
    
    // Validate required fields
    const validatedWalletAddress = validateWalletAddress(wallet_address, 'wallet_address')
    if (validatedWalletAddress instanceof NextResponse) {
      return validatedWalletAddress
    }
    
    if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
      return handleValidationError('full_name is required and must be a non-empty string', 'full_name')
    }
    
    if (!document_hash || typeof document_hash !== 'string' || document_hash.trim().length === 0) {
      return handleValidationError('document_hash is required and must be a non-empty string', 'document_hash')
    }

    // Map id_type to document_type enum
    const documentTypeMap: Record<string, string> = {
      'passport': 'PASSPORT',
      'aadhar': 'ID_CARD',
      'dl': 'DRIVER_LICENSE'
    }
    const document_type = documentTypeMap[id_type] || 'ID_CARD'

    const supabase = createClient()
    if (!supabase) {
      logger.error('Supabase not configured')
      return createErrorResponse('Database not configured', 500, undefined, 'CONFIG_ERROR')
    }

    // Check if KYC already exists - check both columns
    const normalizedAddress = validatedWalletAddress.toLowerCase()
    const { data: existingKYC } = await (supabase as any)
      .from('kyc_documents')
      .select('id, status, wallet_address, user_wallet')
      .or(`user_wallet.eq.${normalizedAddress},wallet_address.eq.${normalizedAddress}`)
      .maybeSingle()

    if (existingKYC) {
      // Update existing KYC
      const { data, error } = await (supabase as any)
        .from('kyc_documents')
        .update({
          document_type,
          full_name,
          date_of_birth,
          nationality,
          address,
          city,
          state,
          pincode,
          id_type,
          id_number,
          address_proof_type,
          document_hash,
          status,
          submitted_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .or(`user_wallet.eq.${normalizedAddress},wallet_address.eq.${normalizedAddress}`)
        .select()
        .single()

      if (error) {
        logger.error('Error updating KYC', error, {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        })
        const sanitizedError = sanitizeError(error)
        return createErrorResponse(
          'Failed to update KYC',
          500,
          sanitizedError,
          'DATABASE_ERROR'
        )
      }

      // Update user's kyc_status
      await (supabase as any)
        .from('users')
        .update({ kyc_status: status })
        .eq('wallet_address', validatedWalletAddress.toLowerCase())

      return NextResponse.json({
        success: true,
        message: 'KYC updated successfully',
        kyc: data
      })
    }

    // Insert new KYC
    const { data, error } = await (supabase as any)
      .from('kyc_documents')
      .insert({
        user_wallet: wallet_address.toLowerCase(), // Old column name
        wallet_address: wallet_address.toLowerCase(), // New column name
        document_type,
        full_name,
        date_of_birth,
        nationality,
        address,
        city,
        state,
        pincode,
        id_type,
        id_number,
        address_proof_type,
        document_hash,
        status,
        submitted_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      logger.error('Error inserting KYC', error, {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code
      })
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to save KYC',
        500,
        sanitizedError,
        'DATABASE_ERROR'
      )
    }

    // Update user's kyc_status
    await (supabase as any)
      .from('users')
      .update({ kyc_status: status })
      .eq('wallet_address', validatedWalletAddress.toLowerCase())

    return NextResponse.json({
      success: true,
      message: 'KYC submitted successfully',
      documentHash: document_hash,
      status: 'PENDING',
      kyc: data
    })
  } catch (error: unknown) {
    logger.error('KYC submission error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to submit KYC',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}

// Get KYC status
export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const address = searchParams.get('address')
    
    const validatedAddress = validateWalletAddress(address, 'address')
    if (validatedAddress instanceof NextResponse) {
      return NextResponse.json(
        validatedAddress,
        { headers: getNoCacheHeaders() }
      )
    }

    const supabase = createClient()
    if (!supabase) {
      return NextResponse.json(
        { error: 'Database not configured' },
        { 
          status: 500,
          headers: getNoCacheHeaders(),
        }
      )
    }

    // Fetch from database - select only needed fields for status check
    const { data, error } = await (supabase as any)
      .from('kyc_documents')
      .select('id, user_wallet, status, document_hash, submitted_at')
      .eq('user_wallet', validatedAddress.toLowerCase())
      .single()

    if (error || !data) {
      return NextResponse.json({
        exists: false,
        status: 'NOT_SUBMITTED'
      }, {
        headers: getNoCacheHeaders(),
      })
    }

    return NextResponse.json({
      exists: true,
      status: data.status,
      kyc: data
    }, {
      headers: getNoCacheHeaders(),
    })
  } catch (error: unknown) {
    logger.error('KYC fetch error', error)
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch KYC status',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
