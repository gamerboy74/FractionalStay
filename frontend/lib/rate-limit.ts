/**
 * Rate Limiting Utility
 * Implements token bucket algorithm for API rate limiting
 * Tracks requests by IP address and/or wallet address
 */

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  identifier?: string; // IP address or wallet address
}

interface RateLimitResult {
  success: boolean;
  remaining: number;
  reset: number; // Timestamp when limit resets
  limit: number;
}

interface TokenBucket {
  tokens: number;
  lastRefill: number;
  maxTokens: number;
  refillRate: number; // tokens per millisecond
}

// In-memory store for rate limiters (fallback)
// In production with multiple instances, use Supabase or Redis for distributed rate limiting
const rateLimiters = new Map<string, TokenBucket>();

/**
 * Get distributed rate limiter (Supabase-based) if available, otherwise use in-memory
 * This allows rate limiting to work across multiple server instances
 */
async function getDistributedRateLimiter(
  identifier: string,
  maxRequests: number,
  windowMs: number
): Promise<TokenBucket | null> {
  // Try to use Supabase for distributed rate limiting if available
  try {
    const { supabaseAdmin } = await import('./supabase')
    if (supabaseAdmin) {
      // Check if rate_limits table exists (create if needed)
      const { data, error } = await supabaseAdmin
        .from('rate_limits')
        .select('*')
        .eq('identifier', identifier)
        .eq('max_requests', maxRequests)
        .eq('window_ms', windowMs)
        .single()

      if (error && error.code === 'PGRST116') {
        // No existing record, create new bucket
        const now = Date.now()
        const newBucket: TokenBucket = {
          tokens: maxRequests,
          lastRefill: now,
          maxTokens: maxRequests,
          refillRate: maxRequests / windowMs,
        }
        
        // Try to insert (may fail if table doesn't exist - that's ok, fallback to in-memory)
        try {
          await supabaseAdmin
            .from('rate_limits')
            .insert({
              identifier,
              max_requests: maxRequests,
              window_ms: windowMs,
              tokens: maxRequests,
              last_refill: new Date(now).toISOString(),
              updated_at: new Date(now).toISOString(),
            } as any)
        } catch {
          // Table might not exist - fallback to in-memory
        }

        return newBucket
      }

      if (data) {
        // Refill tokens based on elapsed time
        const now = Date.now()
        const dataTyped = data as any
        const lastRefill = new Date(dataTyped.last_refill).getTime()
        const elapsed = now - lastRefill
        const tokensToAdd = elapsed * (maxRequests / windowMs)
        const newTokens = Math.min(maxRequests, (dataTyped.tokens || 0) + tokensToAdd)

        // Update in database
        await (supabaseAdmin
          .from('rate_limits') as any)
          .update({
            tokens: newTokens,
            last_refill: new Date(now).toISOString(),
            updated_at: new Date(now).toISOString(),
          })
          .eq('identifier', identifier)
          .eq('max_requests', maxRequests)
          .eq('window_ms', windowMs)

        return {
          tokens: newTokens,
          lastRefill: now,
          maxTokens: maxRequests,
          refillRate: maxRequests / windowMs,
        }
      }
    }
  } catch (error) {
    // Supabase not available or table doesn't exist - fallback to in-memory
    // This is expected in development or if rate_limits table hasn't been created
  }

  return null // Signal to use in-memory fallback
}

// Default configurations for different route types
// More lenient limits in development to prevent rate limit errors during development
const isDevelopment = process.env.NODE_ENV === 'development';

export const RATE_LIMIT_CONFIGS = {
  READ: {
    maxRequests: isDevelopment ? 1000 : 100, // Much higher in dev
    windowMs: 60 * 1000, // 1 minute
  },
  WRITE: {
    maxRequests: isDevelopment ? 100 : 10, // Much higher in dev
    windowMs: 60 * 1000, // 1 minute
  },
  ADMIN: {
    maxRequests: isDevelopment ? 100 : 5, // Much higher in dev (was causing issues)
    windowMs: 60 * 1000, // 1 minute
  },
  UPLOAD: {
    maxRequests: isDevelopment ? 50 : 5, // Higher in dev
    windowMs: 60 * 1000, // 1 minute
  },
} as const;

/**
 * Get client identifier from request
 * Tries to get IP address from headers, falls back to a default
 */
function getClientIdentifier(request: Request): string {
  // Try to get IP from various headers (for proxies/load balancers)
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfConnectingIp = request.headers.get('cf-connecting-ip'); // Cloudflare
  
  let ip = 'unknown';
  
  if (forwarded) {
    // x-forwarded-for can contain multiple IPs, take the first one
    ip = forwarded.split(',')[0].trim();
  } else if (realIp) {
    ip = realIp;
  } else if (cfConnectingIp) {
    ip = cfConnectingIp;
  }
  
  // Also try to get wallet address from request if available
  // This would need to be extracted from the request body/headers
  // For now, we'll use IP-based limiting
  
  return ip;
}

/**
 * Get or create a token bucket for an identifier
 */
function getTokenBucket(
  identifier: string,
  maxRequests: number,
  windowMs: number
): TokenBucket {
  const key = `${identifier}:${maxRequests}:${windowMs}`;
  
  if (!rateLimiters.has(key)) {
    rateLimiters.set(key, {
      tokens: maxRequests,
      lastRefill: Date.now(),
      maxTokens: maxRequests,
      refillRate: maxRequests / windowMs, // tokens per millisecond
    });
  }
  
  return rateLimiters.get(key)!;
}

/**
 * Refill tokens in a bucket based on elapsed time
 */
function refillTokens(bucket: TokenBucket): void {
  const now = Date.now();
  const elapsed = now - bucket.lastRefill;
  
  if (elapsed > 0) {
    const tokensToAdd = elapsed * bucket.refillRate;
    bucket.tokens = Math.min(bucket.maxTokens, bucket.tokens + tokensToAdd);
    bucket.lastRefill = now;
  }
}

/**
 * Check if a request should be rate limited
 * Uses token bucket algorithm with distributed support
 */
async function checkRateLimit(
  identifier: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  // Try distributed rate limiting first
  const distributedBucket = await getDistributedRateLimiter(identifier, maxRequests, windowMs)
  
  if (distributedBucket) {
    // Use distributed bucket
    const bucket = distributedBucket
    
    // Check if we have enough tokens
    if (bucket.tokens >= 1) {
      // Decrement token in database
      try {
        const { supabaseAdmin } = await import('./supabase')
        if (supabaseAdmin) {
          await (supabaseAdmin
            .from('rate_limits') as any)
            .update({
              tokens: bucket.tokens - 1,
              updated_at: new Date().toISOString(),
            })
            .eq('identifier', identifier)
            .eq('max_requests', maxRequests)
            .eq('window_ms', windowMs)
        }
      } catch (error) {
        // Fallback to in-memory if update fails
      }

      return {
        success: true,
        remaining: Math.floor(bucket.tokens - 1),
        reset: bucket.lastRefill + windowMs,
        limit: maxRequests,
      }
    }
    
    // Rate limit exceeded
    const resetTime = bucket.lastRefill + windowMs
    return {
      success: false,
      remaining: 0,
      reset: resetTime,
      limit: maxRequests,
    }
  }

  // Fallback to in-memory rate limiting
  const bucket = getTokenBucket(identifier, maxRequests, windowMs)
  
  // Refill tokens based on elapsed time
  refillTokens(bucket)
  
  // Check if we have enough tokens
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1
    return {
      success: true,
      remaining: Math.floor(bucket.tokens),
      reset: bucket.lastRefill + windowMs,
      limit: maxRequests,
    }
  }
  
  // Rate limit exceeded
  const resetTime = bucket.lastRefill + windowMs
  return {
    success: false,
    remaining: 0,
    reset: resetTime,
    limit: maxRequests,
  }
}

/**
 * Clean up old rate limiters (prevent memory leak)
 * Call this periodically in production
 */
export function cleanupRateLimiters(): void {
  const now = Date.now();
  const maxAge = 60 * 60 * 1000; // 1 hour
  
  for (const [key, bucket] of rateLimiters.entries()) {
    if (now - bucket.lastRefill > maxAge) {
      rateLimiters.delete(key);
    }
  }
}

/**
 * Main rate limiting function
 * @param request - The incoming request
 * @param config - Rate limit configuration (or use default based on route type)
 * @returns Rate limit result
 */
export async function rateLimit(
  request: Request,
  config?: { maxRequests?: number; windowMs?: number; routeType?: keyof typeof RATE_LIMIT_CONFIGS; walletAddress?: string }
): Promise<RateLimitResult> {
  // Use wallet address if provided (for authenticated users), otherwise use IP
  const identifier = config?.walletAddress 
    ? `wallet:${config.walletAddress.toLowerCase()}`
    : getClientIdentifier(request)
  
  // Use provided config or default based on route type
  let maxRequests: number;
  let windowMs: number;
  
  if (config?.routeType) {
    const routeConfig = RATE_LIMIT_CONFIGS[config.routeType];
    maxRequests = config.maxRequests ?? routeConfig.maxRequests;
    windowMs = config.windowMs ?? routeConfig.windowMs;
    
    // Higher limits for authenticated users (wallet-based)
    if (config.walletAddress) {
      maxRequests = Math.floor(maxRequests * 1.5) // 50% higher limit for authenticated users
    }
  } else {
    maxRequests = config?.maxRequests ?? RATE_LIMIT_CONFIGS.READ.maxRequests;
    windowMs = config?.windowMs ?? RATE_LIMIT_CONFIGS.READ.windowMs;
    
    if (config?.walletAddress) {
      maxRequests = Math.floor(maxRequests * 1.5)
    }
  }
  
  return checkRateLimit(identifier, maxRequests, windowMs);
}

/**
 * Rate limit middleware for Next.js API routes
 * Returns a 429 response if rate limit is exceeded
 */
export async function withRateLimit(
  request: Request,
  handler: () => Promise<Response>,
  config?: { maxRequests?: number; windowMs?: number; routeType?: keyof typeof RATE_LIMIT_CONFIGS }
): Promise<Response> {
  const result = await rateLimit(request, config);
  
  if (!result.success) {
    return new Response(
      JSON.stringify({
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: Math.ceil((result.reset - Date.now()) / 1000),
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'X-RateLimit-Limit': result.limit.toString(),
          'X-RateLimit-Remaining': result.remaining.toString(),
          'X-RateLimit-Reset': result.reset.toString(),
          'Retry-After': Math.ceil((result.reset - Date.now()) / 1000).toString(),
        },
      }
    );
  }
  
  // Add rate limit headers to response
  const response = await handler();
  const headers = new Headers(response.headers);
  headers.set('X-RateLimit-Limit', result.limit.toString());
  headers.set('X-RateLimit-Remaining', result.remaining.toString());
  headers.set('X-RateLimit-Reset', result.reset.toString());
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Cleanup old rate limiters every 10 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupRateLimiters, 10 * 60 * 1000);
}

