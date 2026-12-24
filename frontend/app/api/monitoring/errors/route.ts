/**
 * Error Tracking Endpoint
 * Receives and stores error reports
 */

import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger.enhanced'
import { createErrorResponse, sanitizeError } from '@/lib/api-errors'

export const dynamic = 'force-dynamic'

interface ErrorPayload {
  message: string
  stack?: string
  name: string
  timestamp: string
  sessionId: string
  userId?: string
  url?: string
  userAgent?: string
  context?: Record<string, any>
  severity: 'low' | 'medium' | 'high' | 'critical'
}

/**
 * POST /api/monitoring/errors
 * Receive error reports from clients
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting (more lenient for errors - we want to track all errors)
    const rateLimitResult = await rateLimit(request, { 
      routeType: 'WRITE',
      maxRequests: 50, // Allow more error reports
      windowMs: 60 * 1000,
    })
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429 }
      )
    }

    const body: ErrorPayload = await request.json()

    // Validate payload
    if (!body.message || !body.sessionId) {
      return createErrorResponse(
        'Invalid error payload',
        400,
        'message and sessionId are required',
        'VALIDATION_ERROR'
      )
    }

    // Log error (in production, store in database or send to error tracking service)
    logger.error('Client error reported', new Error(body.message), {
      sessionId: body.sessionId,
      userId: body.userId,
      url: body.url,
      severity: body.severity,
      context: body.context,
      stack: body.stack,
    })

    // TODO: Store error in database or send to error tracking service
    // Example: await supabase.from('error_reports').insert(body)
    // Or send to Sentry, LogRocket, etc.

    // Alert on critical errors
    if (body.severity === 'critical') {
      // TODO: Send alert (email, Slack, PagerDuty, etc.)
      logger.warn('Critical error detected', {
        message: body.message,
        sessionId: body.sessionId,
        userId: body.userId,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    logger.error('Error processing error report', error)
    return createErrorResponse(
      'Failed to process error report',
      500,
      sanitizeError(error),
      'INTERNAL_ERROR'
    )
  }
}


