/**
 * Metrics Endpoint
 * Receives and stores performance metrics
 */

import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger.enhanced'
import { createErrorResponse, sanitizeError } from '@/lib/api-errors'

export const dynamic = 'force-dynamic'

interface MetricsPayload {
  sessionId: string
  metrics: Array<{
    name: string
    duration: number
    timestamp: string
    meta?: Record<string, any>
  }>
}

/**
 * POST /api/monitoring/metrics
 * Receive performance metrics from clients
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting (more lenient for metrics)
    const rateLimitResult = await rateLimit(request, { 
      routeType: 'WRITE',
      maxRequests: 20, // Allow more frequent metric submissions
      windowMs: 60 * 1000,
    })
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429 }
      )
    }

    const body: MetricsPayload = await request.json()

    // Validate payload
    if (!body.sessionId || !Array.isArray(body.metrics)) {
      return createErrorResponse(
        'Invalid metrics payload',
        400,
        'sessionId and metrics array are required',
        'VALIDATION_ERROR'
      )
    }

    // Log metrics (in production, store in database or send to monitoring service)
    logger.info('Performance metrics received', {
      sessionId: body.sessionId,
      metricCount: body.metrics.length,
      metrics: body.metrics.map(m => ({
        name: m.name,
        duration: m.duration,
        type: m.meta?.type,
      })),
    })

    // TODO: Store metrics in database or send to monitoring service
    // Example: await supabase.from('performance_metrics').insert(body.metrics)

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    logger.error('Error processing metrics', error)
    return createErrorResponse(
      'Failed to process metrics',
      500,
      sanitizeError(error),
      'INTERNAL_ERROR'
    )
  }
}


