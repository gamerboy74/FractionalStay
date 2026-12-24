import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'

// Disable Next.js caching - debug endpoints should always fetch fresh data
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

// Debug endpoint to check user status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const wallet = searchParams.get('wallet')
    
    if (!wallet) {
      return NextResponse.json({ error: 'Wallet address required' }, { 
        status: 400,
        headers: getNoCacheHeaders(),
      })
    }

    const supabase = createClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { 
        status: 500,
        headers: getNoCacheHeaders(),
      })
    }

    const normalizedWallet = wallet.toLowerCase()

    // Check in database - get all matches (not just single)
    // Select only fields we actually return
    const { data, error } = await (supabase as any)
      .from('users')
      .select('wallet_address, role, kyc_status, name, email, created_at')
      .eq('wallet_address', normalizedWallet)

    if (error) {
      return NextResponse.json({
        found: false,
        wallet: normalizedWallet,
        error: error.message,
        hint: 'Database query error'
      }, {
        headers: getNoCacheHeaders(),
      })
    }

    if (!data || data.length === 0) {
      return NextResponse.json({
        found: false,
        wallet: normalizedWallet,
        hint: 'User not found. Please register first.',
        allUsers: 'Run query: SELECT wallet_address, role FROM users LIMIT 10'
      }, {
        headers: getNoCacheHeaders(),
      })
    }

    // No need to map since we already selected only needed fields
    return NextResponse.json({
      found: true,
      wallet: normalizedWallet,
      count: data.length,
      users: data
    }, {
      headers: getNoCacheHeaders(),
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { 
        status: 500,
        headers: getNoCacheHeaders(),
      }
    )
  }
}
