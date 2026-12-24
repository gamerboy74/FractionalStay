import { NextResponse } from 'next/server'
import { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { REVALIDATE_ROUTE_CONFIG, CACHE_TIERS } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { validateWalletAddress } from '@/lib/input-validator'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { getCachedResponse, setCachedResponse, CACHE_TTL } from '@/lib/api-cache'

// Cache portfolio for 30 seconds (changes with transactions but not too frequently)
export const dynamic = REVALIDATE_ROUTE_CONFIG(30).dynamic
export const revalidate = REVALIDATE_ROUTE_CONFIG(30).revalidate
export const fetchCache = REVALIDATE_ROUTE_CONFIG(30).fetchCache

/**
 * GET /api/users/[wallet]/portfolio
 * Fetch user's property portfolio with details
 */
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

    const { wallet } = params
    
    // Validate wallet address
    const validatedWallet = validateWalletAddress(wallet, 'wallet')
    if (validatedWallet instanceof NextResponse) {
      return validatedWallet
    }
    const normalizedWallet = validatedWallet

    // Check cache
    const cached = getCachedResponse<{
      portfolio: unknown[]
      summary: Record<string, string | number>
    }>('/api/users/[wallet]/portfolio', { wallet: normalizedWallet })

    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          ...CACHE_TIERS.DYNAMIC,
          'X-Cache': 'HIT',
        },
      })
    }

    // Fetch portfolio - select only needed fields
    const { data: portfolioData, error: portfolioError } = await (supabaseAdmin as any)
      .from('user_portfolios')
      .select('token_id, user_wallet, shares_owned, total_invested, property_name, last_updated')
      .eq('user_wallet', normalizedWallet)
      .order('last_updated', { ascending: false })

    logger.info('Portfolio query result', { 
      found: portfolioData?.length || 0,
      error: portfolioError?.message 
    })

    if (portfolioError) {
      logger.error('Error fetching portfolio', { error: portfolioError, wallet: normalizedWallet })
      throw portfolioError
    }

    // If no portfolio, return empty
    if (!portfolioData || portfolioData.length === 0) {
      return NextResponse.json({
        portfolio: [],
        summary: {
          total_properties: 0,
          total_invested: '0',
          current_value: '0',
          profit_loss: '0',
          profit_loss_percentage: '0'
        }
      })
    }

    // Fetch property details separately - select only needed fields
    const tokenIds = portfolioData.map((p: any) => p.token_id)
    const { data: propertiesData, error: propertiesError } = await (supabaseAdmin as any)
      .from('properties')
      .select('token_id, name, location, property_type, total_shares, price_per_share, images, status')
      .in('token_id', tokenIds)

    if (propertiesError) {
      logger.warn('Error fetching properties', { error: propertiesError })
    }

    // Merge portfolio with property details
    const portfolio = portfolioData.map((p: any) => {
      const property = propertiesData?.find((prop: any) => prop.token_id === p.token_id)
      // price_per_share in database is already in USDC (e.g., 751 means $751)
      // Don't divide by 1e6
      const currentValue = property ? (parseFloat(property.price_per_share) * p.shares_owned).toString() : '0'
      
      return {
        token_id: p.token_id,
        shares: p.shares_owned,
        total_invested: p.total_invested,
        current_value: currentValue,
        property: {
          name: property?.name || p.property_name,
          location: property?.location,
          property_type: property?.property_type,
          total_shares: property?.total_shares,
          price_per_share: property?.price_per_share,
          images: property?.images,
          status: property?.status
        }
      }
    })

    // Calculate total investment and current value
    const totalInvested = portfolio.reduce(
      (sum: number, item: any) => sum + parseFloat(item.total_invested || '0'),
      0
    )

    const currentValue = portfolio.reduce(
      (sum: number, item: any) => sum + parseFloat(item.current_value || '0'),
      0
    )

    logger.debug('Portfolio fetched', { 
      wallet: normalizedWallet,
      properties: portfolio.length 
    })

    const response = {
      portfolio: portfolio,
      summary: {
        total_properties: portfolio.length,
        total_invested: totalInvested.toFixed(2),
        current_value: currentValue.toFixed(2),
        profit_loss: (currentValue - totalInvested).toFixed(2),
        profit_loss_percentage: totalInvested > 0 
          ? ((currentValue - totalInvested) / totalInvested * 100).toFixed(2)
          : '0.00'
      }
    }

    // Cache the response
    setCachedResponse(
      '/api/users/[wallet]/portfolio',
      response,
      CACHE_TTL.USER_SPECIFIC,
      { wallet: normalizedWallet }
    )

    return NextResponse.json(response, {
      headers: {
        ...CACHE_TIERS.DYNAMIC,
        'X-Cache': 'MISS',
      },
    })

  } catch (error: unknown) {
    logger.error('Error fetching portfolio', error, { wallet: 'request-failed' })
    const sanitizedError = sanitizeError(error)
    return createErrorResponse(
      'Failed to fetch portfolio',
      500,
      sanitizedError,
      'INTERNAL_ERROR'
    )
  }
}
