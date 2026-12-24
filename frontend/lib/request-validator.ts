/**
 * Request Validation Middleware
 * Validates request structure, headers, and body
 */

import { NextRequest, NextResponse } from 'next/server'
import { logger } from './logger.enhanced'
import { sanitizeObject, validateOrigin } from './security'
import { createErrorResponse } from './api-errors'

/**
 * Allowed origins for CORS
 */
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:3000', 'https://fractionalstay.vercel.app']

/**
 * Maximum request body size (10MB)
 */
const MAX_BODY_SIZE = 10 * 1024 * 1024

/**
 * Validate request headers
 */
export function validateHeaders(request: NextRequest): { valid: boolean; error?: string } {
  const contentType = request.headers.get('content-type')
  const contentLength = request.headers.get('content-length')
  const origin = request.headers.get('origin')

  // Validate Content-Length
  if (contentLength) {
    const size = parseInt(contentLength, 10)
    if (isNaN(size) || size > MAX_BODY_SIZE) {
      return {
        valid: false,
        error: `Request body too large. Maximum size: ${MAX_BODY_SIZE / 1024 / 1024}MB`,
      }
    }
  }

  // Validate Origin for CORS
  if (origin && !validateOrigin(origin, ALLOWED_ORIGINS)) {
    logger.warn('Invalid origin', { origin, allowedOrigins: ALLOWED_ORIGINS })
    return {
      valid: false,
      error: 'Invalid origin',
    }
  }

  return { valid: true }
}

/**
 * Validate and parse request body
 */
export async function validateRequestBody(
  request: NextRequest,
  maxSize: number = MAX_BODY_SIZE
): Promise<{ valid: boolean; data?: any; error?: string }> {
  try {
    const contentLength = request.headers.get('content-length')
    
    if (contentLength) {
      const size = parseInt(contentLength, 10)
      if (size > maxSize) {
        return {
          valid: false,
          error: `Request body too large. Maximum size: ${maxSize / 1024 / 1024}MB`,
        }
      }
    }

    // Clone request to avoid consuming the stream
    const clonedRequest = request.clone()
    const body = await clonedRequest.json()

    // Sanitize object recursively
    const sanitized = sanitizeObject(body)

    return {
      valid: true,
      data: sanitized,
    }
  } catch (error) {
    logger.error('Error parsing request body', error)
    return {
      valid: false,
      error: 'Invalid request body format',
    }
  }
}

/**
 * Validate request method
 */
export function validateMethod(
  request: NextRequest,
  allowedMethods: string[]
): { valid: boolean; error?: string } {
  const method = request.method

  if (!allowedMethods.includes(method)) {
    return {
      valid: false,
      error: `Method ${method} not allowed. Allowed methods: ${allowedMethods.join(', ')}`,
    }
  }

  return { valid: true }
}

/**
 * Request validation middleware
 */
export function withRequestValidation(
  handler: (request: NextRequest, ...args: any[]) => Promise<Response>,
  options: {
    methods?: string[]
    validateBody?: boolean
    maxBodySize?: number
  } = {}
) {
  return async (request: NextRequest, ...args: any[]): Promise<Response> => {
    // Validate headers
    const headersValidation = validateHeaders(request)
    if (!headersValidation.valid) {
      return createErrorResponse(
        headersValidation.error || 'Invalid request headers',
        400,
        undefined,
        'VALIDATION_ERROR'
      )
    }

    // Validate method
    if (options.methods) {
      const methodValidation = validateMethod(request, options.methods)
      if (!methodValidation.valid) {
        return createErrorResponse(
          methodValidation.error || 'Method not allowed',
          405,
          undefined,
          'METHOD_NOT_ALLOWED'
        )
      }
    }

    // Validate body if needed
    if (options.validateBody && ['POST', 'PUT', 'PATCH'].includes(request.method)) {
      const bodyValidation = await validateRequestBody(
        request,
        options.maxBodySize || MAX_BODY_SIZE
      )
      if (!bodyValidation.valid) {
        return createErrorResponse(
          bodyValidation.error || 'Invalid request body',
          400,
          undefined,
          'VALIDATION_ERROR'
        )
      }
    }

    // Call handler
    return handler(request, ...args)
  }
}

/**
 * CORS headers helper
 */
export function getCORSHeaders(origin: string | null): Record<string, string> {
  const isAllowed = origin ? validateOrigin(origin, ALLOWED_ORIGINS) : false

  return {
    'Access-Control-Allow-Origin': isAllowed ? origin! : ALLOWED_ORIGINS[0] || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400', // 24 hours
  }
}

/**
 * Handle CORS preflight requests
 */
export function handleCORS(request: NextRequest): NextResponse | null {
  if (request.method === 'OPTIONS') {
    const origin = request.headers.get('origin')
    return new NextResponse(null, {
      status: 204,
      headers: getCORSHeaders(origin),
    })
  }

  return null
}

