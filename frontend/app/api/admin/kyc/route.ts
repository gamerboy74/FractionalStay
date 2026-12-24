import { NextRequest, NextResponse } from 'next/server'
import { DYNAMIC_ROUTE_CONFIG } from '@/lib/api-utils'
import { rateLimit } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { sanitizeError, createErrorResponse } from '@/lib/api-errors'
import { withRole, UserRole } from '@/lib/auth-middleware'

// Disable Next.js caching - KYC list is dynamic
export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache

// Get all pending KYC submissions
export async function GET(request: NextRequest) {
  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting
      const rateLimitResult = await rateLimit(request, { routeType: 'ADMIN' });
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

      // TODO: Fetch from database
      // For now, return mock data
      const mockSubmissions = [
        {
          id: '1',
          address: '0x1234...5678',
          name: 'John Doe',
          email: 'john@example.com',
          documentHash: 'ipfs://Qm...',
          status: 'PENDING',
          submittedAt: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
          idType: 'Aadhar',
          proofType: 'Utility Bill'
        },
        {
          id: '2',
          address: '0xabcd...efgh',
          name: 'Jane Smith',
          email: 'jane@example.com',
          documentHash: 'ipfs://Qm...',
          status: 'PENDING',
          submittedAt: new Date(Date.now() - 172800000).toISOString(), // 2 days ago
          idType: 'Passport',
          proofType: 'Bank Statement'
        }
      ]

      logger.info('KYC list fetched', { count: mockSubmissions.length, admin: walletAddress });
      return NextResponse.json({
        submissions: mockSubmissions,
        total: mockSubmissions.length
      })
    } catch (error: unknown) {
      logger.error('KYC list error', error)
      const sanitizedError = sanitizeError(error)
      return createErrorResponse(
        'Failed to fetch KYC submissions',
        500,
        sanitizedError,
        'INTERNAL_ERROR'
      )
    }
  });
}
