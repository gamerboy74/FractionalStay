/**
 * Image Preloader Utility
 * Preloads images in parallel for better performance
 */

import { getImageUrl } from './image-utils-optimized'
import { logger } from './logger'

export interface PreloadOptions {
  timeout?: number // Timeout in milliseconds (default: 5000ms)
  onProgress?: (loaded: number, total: number) => void // Progress callback
}

/**
 * Preload a single image
 */
function preloadImage(src: string, timeout: number = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const timeoutId = setTimeout(() => {
      img.onload = null
      img.onerror = null
      reject(new Error(`Image preload timeout: ${src}`))
    }, timeout)

    img.onload = () => {
      clearTimeout(timeoutId)
      resolve()
    }

    img.onerror = () => {
      clearTimeout(timeoutId)
      // Don't reject on error - just log it
      logger.debug('Image preload failed', { src })
      clearTimeout(timeoutId)
      resolve() // Resolve anyway to not block other images
    }

    img.src = src
  })
}

/**
 * Preload multiple images in parallel
 * Uses Promise.allSettled to handle failures gracefully
 */
export async function preloadImages(
  imageUrls: (string | null | undefined)[],
  options: PreloadOptions = {}
): Promise<{ loaded: number; failed: number; total: number }> {
  const { timeout = 5000, onProgress } = options

  // Filter out null/undefined and convert to proper URLs
  const validUrls = imageUrls
    .filter((url): url is string => {
      if (!url) return false
      const imageUrl = getImageUrl(url)
      return imageUrl !== null && imageUrl !== ''
    })
    .map((url) => getImageUrl(url) as string)

  if (validUrls.length === 0) {
    return { loaded: 0, failed: 0, total: 0 }
  }

  logger.debug('Preloading images', { count: validUrls.length })

  // Preload all images in parallel
  const results = await Promise.allSettled(
    validUrls.map((url) => preloadImage(url, timeout))
  )

  const loaded = results.filter((r) => r.status === 'fulfilled').length
  const failed = results.filter((r) => r.status === 'rejected').length

  logger.debug('Image preload complete', {
    loaded,
    failed,
    total: validUrls.length,
  })

  if (onProgress) {
    onProgress(loaded, validUrls.length)
  }

  return { loaded, failed, total: validUrls.length }
}

/**
 * Preload images for properties (first image of each property)
 */
export async function preloadPropertyImages(
  properties: Array<{ images?: string[] | null }>,
  options: PreloadOptions = {}
): Promise<{ loaded: number; failed: number; total: number }> {
  // Extract first image from each property
  const imageUrls = properties
    .map((property) => property.images?.[0])
    .filter((url): url is string => !!url)

  return preloadImages(imageUrls, options)
}

/**
 * Preload images with intersection observer for lazy loading
 * Only preloads images when they're about to become visible
 */
export function createLazyImagePreloader(
  container: HTMLElement | null,
  options: PreloadOptions & { rootMargin?: string } = {}
): () => void {
  if (!container) {
    return () => {} // No-op cleanup
  }

  const { rootMargin = '200px', timeout = 5000 } = options

  const observer = new IntersectionObserver(
    (entries) => {
      const imagesToPreload: string[] = []

      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement
          const src = img.dataset.src || img.src
          if (src) {
            imagesToPreload.push(src)
          }
        }
      })

      if (imagesToPreload.length > 0) {
        preloadImages(imagesToPreload, { timeout }).catch((error) => {
          logger.debug('Lazy preload error', { error })
        })
      }
    },
    {
      rootMargin,
    }
  )

  // Observe all images in container
  const images = container.querySelectorAll('img[data-src]')
  images.forEach((img) => observer.observe(img))

  // Return cleanup function
  return () => {
    observer.disconnect()
  }
}

