/**
 * Optimized Image Utility Functions for Production
 * Handles IPFS image fetching with multiple gateways, caching, and error handling
 */

import { logger } from './logger'

// Multiple IPFS gateways for redundancy and performance
const IPFS_GATEWAYS = [
  process.env.NEXT_PUBLIC_PINATA_GATEWAY || 'gateway.pinata.cloud',
  'ipfs.io',
  'cloudflare-ipfs.com',
  'dweb.link',
  'gateway.ipfs.io',
]

// Cache for metadata to avoid repeated fetches
const metadataCache = new Map<string, { data: any; timestamp: number }>()
const METADATA_CACHE_TTL = 1000 * 60 * 10 // 10 minutes

// Cache for image availability checks
const imageAvailabilityCache = new Map<string, { available: boolean; timestamp: number }>()
const IMAGE_AVAILABILITY_CACHE_TTL = 1000 * 60 * 5 // 5 minutes

/**
 * Get IPFS URL with fallback gateways
 */
export function getIPFSGatewayUrl(hash: string, gatewayIndex: number = 0): string {
  const hashClean = hash.replace('ipfs://', '').replace(/^\/+/, '')
  const gateway = IPFS_GATEWAYS[gatewayIndex % IPFS_GATEWAYS.length]
  return `https://${gateway}/ipfs/${hashClean}`
}

/**
 * Convert any image reference to a proper URL with gateway fallback
 */
export function getImageUrl(
  image: string | undefined | null,
  preferredGateway?: number
): string {
  if (!image) return ''

  // If it's already a full HTTP/HTTPS URL, return it
  if (image.startsWith('http://') || image.startsWith('https://')) {
    return image
  }

  // If it's an IPFS URL (ipfs://...), convert to gateway URL
  if (image.startsWith('ipfs://')) {
    const hash = image.replace('ipfs://', '')
    return getIPFSGatewayUrl(hash, preferredGateway || 0)
  }

  // If it's just a CID/hash (starts with Qm or bafy), add gateway
  if (image.startsWith('Qm') || image.startsWith('bafy') || image.startsWith('bafk')) {
    return getIPFSGatewayUrl(image, preferredGateway || 0)
  }

  // Otherwise, it might be just a filename (no valid URL)
  return ''
}

/**
 * Fetch image with multiple gateway fallbacks
 */
export async function fetchImageWithFallback(
  imageHash: string,
  options: {
    timeout?: number
    retries?: number
    onProgress?: (gateway: string, attempt: number) => void
  } = {}
): Promise<{ url: string; gateway: string } | null> {
  const { timeout = 5000, retries = 3, onProgress } = options
  const hash = imageHash.replace('ipfs://', '')

  // Check cache first
  const cacheKey = `image_${hash}`
  const cached = imageAvailabilityCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < IMAGE_AVAILABILITY_CACHE_TTL) {
    if (cached.available) {
      return { url: getIPFSGatewayUrl(hash, 0), gateway: IPFS_GATEWAYS[0] }
    }
  }

  // Try each gateway in parallel (with timeout)
  const attempts = Math.min(retries, IPFS_GATEWAYS.length)
  const promises = IPFS_GATEWAYS.slice(0, attempts).map(async (gateway, index) => {
    const url = getIPFSGatewayUrl(hash, index)
    
    if (onProgress) {
      onProgress(gateway, index + 1)
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(url, {
        method: 'HEAD', // Only check if image exists, don't download
        signal: controller.signal,
        cache: 'force-cache', // Use browser cache
      })

      clearTimeout(timeoutId)

      if (response.ok) {
        // Cache successful result
        imageAvailabilityCache.set(cacheKey, {
          available: true,
          timestamp: Date.now(),
        })
        return { url, gateway }
      }
    } catch (error) {
      logger.debug(`Gateway ${gateway} failed for image ${hash}`, { error })
    }

    return null
  })

  // Wait for first successful response
  const results = await Promise.allSettled(promises)
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      return result.value
    }
  }

  // If all failed, cache the failure and return null
  imageAvailabilityCache.set(cacheKey, {
    available: false,
    timestamp: Date.now(),
  })

  return null
}

/**
 * Fetch metadata from IPFS with caching
 */
export async function fetchMetadataFromIPFS(
  metadataUri: string,
  options: {
    timeout?: number
    useCache?: boolean
  } = {}
): Promise<any | null> {
  const { timeout = 10000, useCache = true } = options

  // Check cache first
  if (useCache) {
    const cached = metadataCache.get(metadataUri)
    if (cached && Date.now() - cached.timestamp < METADATA_CACHE_TTL) {
      logger.debug('Using cached metadata', { metadataUri })
      return cached.data
    }
  }

  // Convert ipfs:// to gateway URL
  const hash = metadataUri.replace('ipfs://', '')
  const url = getIPFSGatewayUrl(hash, 0)

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'force-cache', // Use browser cache
      headers: {
        'Accept': 'application/json',
      },
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const metadata = await response.json()

    // Cache the result
    if (useCache) {
      metadataCache.set(metadataUri, {
        data: metadata,
        timestamp: Date.now(),
      })
    }

    logger.debug('Fetched metadata from IPFS', { metadataUri, hasImages: !!metadata.images })
    return metadata
  } catch (error) {
    logger.warn('Failed to fetch metadata from IPFS', {
      metadataUri,
      error: error instanceof Error ? error.message : String(error),
    })

    // Try fallback gateway
    if (IPFS_GATEWAYS.length > 1) {
      try {
        const fallbackUrl = getIPFSGatewayUrl(hash, 1)
        const response = await fetch(fallbackUrl, {
          cache: 'force-cache',
          headers: {
            'Accept': 'application/json',
          },
        })

        if (response.ok) {
          const metadata = await response.json()
          
          if (useCache) {
            metadataCache.set(metadataUri, {
              data: metadata,
              timestamp: Date.now(),
            })
          }

          logger.debug('Fetched metadata from fallback gateway', { metadataUri })
          return metadata
        }
      } catch (fallbackError) {
        logger.debug('Fallback gateway also failed', { metadataUri })
      }
    }

    return null
  }
}

/**
 * Get multiple image URLs from an array with optimization
 */
export function getImageUrls(
  images: string[] | undefined | null,
  preferredGateway?: number
): string[] {
  if (!images || !Array.isArray(images)) return []

  return images
    .map((img) => getImageUrl(img, preferredGateway))
    .filter((url) => url !== '')
}

/**
 * Validate if an image URL is accessible (with caching)
 */
export async function validateImageUrl(
  url: string,
  options: { timeout?: number; useCache?: boolean } = {}
): Promise<boolean> {
  const { timeout = 5000, useCache = true } = options

  // Check cache first
  if (useCache) {
    const cached = imageAvailabilityCache.get(url)
    if (cached && Date.now() - cached.timestamp < IMAGE_AVAILABILITY_CACHE_TTL) {
      return cached.available
    }
  }

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      cache: 'force-cache',
    })

    clearTimeout(timeoutId)
    const isAvailable = response.ok

    // Cache the result
    if (useCache) {
      imageAvailabilityCache.set(url, {
        available: isAvailable,
        timestamp: Date.now(),
      })
    }

    return isAvailable
  } catch {
    // Cache failure
    if (useCache) {
      imageAvailabilityCache.set(url, {
        available: false,
        timestamp: Date.now(),
      })
    }
    return false
  }
}

/**
 * Get optimized placeholder image (blur data URL)
 */
export function getPlaceholderImage(width: number = 400, height: number = 300): string {
  // Generate a lightweight SVG placeholder (URL encoded for better compatibility)
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="14" fill="#9ca3af">Loading...</text></svg>`
  
  // Use encodeURIComponent for better browser compatibility
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/**
 * Get blur placeholder for progressive image loading
 */
export function getBlurPlaceholder(width: number = 400, height: number = 300): string {
  // Create a tiny blurred version (1x1 pixel, scaled up)
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#f3f4f6'
    ctx.fillRect(0, 0, 1, 1)
  }
  
  // Return as data URL (this is a simple placeholder, for production use a proper blur library)
  return getPlaceholderImage(width, height)
}

/**
 * Clear all caches (useful for testing or memory management)
 */
export function clearImageCaches(): void {
  metadataCache.clear()
  imageAvailabilityCache.clear()
  logger.debug('Image caches cleared')
}

/**
 * Get cache statistics
 */
export function getCacheStats(): {
  metadataCacheSize: number
  imageCacheSize: number
} {
  return {
    metadataCacheSize: metadataCache.size,
    imageCacheSize: imageAvailabilityCache.size,
  }
}

