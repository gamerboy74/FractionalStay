import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { getNoCacheHeaders } from '@/lib/api-utils'

// Disable Next.js caching - debug endpoints should always fetch fresh data
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

/**
 * GET /api/debug/properties
 * Debug endpoint to see raw property data including images
 */
export async function GET() {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Database not configured' }, { 
        status: 503,
        headers: getNoCacheHeaders(),
      })
    }

    const { data, error } = await (supabaseAdmin as any)
      .from('properties')
      .select('token_id, name, images, status')
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ 
      success: true,
      properties: data,
      count: data?.length || 0 
    }, {
      headers: getNoCacheHeaders(),
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { 
      status: 500,
      headers: getNoCacheHeaders(),
    })
  }
}
