/**
 * Optimized Image List Component
 * Renders a list of images with lazy loading and preloading
 */

'use client'

import React, { useEffect, useRef, useState } from 'react'
import { OptimizedImage } from './OptimizedImage'
import { preloadImages } from '@/lib/image-preloader'
import { logger } from '@/lib/logger'

interface OptimizedImageListProps {
  images: (string | null | undefined)[]
  alt: string
  width?: number
  height?: number
  className?: string
  priority?: boolean
  lazyLoad?: boolean
  preloadNext?: number // Number of next images to preload
  onImageLoad?: (index: number) => void
}

/**
 * Optimized image list with lazy loading and preloading
 */
export function OptimizedImageList({
  images,
  alt,
  width = 400,
  height = 300,
  className = '',
  priority = false,
  lazyLoad = true,
  preloadNext = 2,
  onImageLoad,
}: OptimizedImageListProps) {
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(
    new Set(priority ? [0] : [])
  )
  const containerRef = useRef<HTMLDivElement>(null)

  // Preload images when they become visible
  useEffect(() => {
    if (!lazyLoad || images.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = parseInt(entry.target.getAttribute('data-index') || '0')
            setVisibleIndices((prev) => {
              const next = new Set(prev)
              next.add(index)
              // Preload next N images
              for (let i = 1; i <= preloadNext; i++) {
                if (index + i < images.length) {
                  next.add(index + i)
                }
              }
              return next
            })
          }
        })
      },
      {
        rootMargin: '200px', // Start loading 200px before image enters viewport
      }
    )

    const imageElements = containerRef.current?.querySelectorAll('[data-index]')
    imageElements?.forEach((el) => observer.observe(el))

    return () => {
      observer.disconnect()
    }
  }, [images.length, lazyLoad, preloadNext])

  // Preload first image and next images
  useEffect(() => {
    if (images.length === 0) return

    const imagesToPreload = images
      .slice(0, Math.min(visibleIndices.size + preloadNext, images.length))
      .filter((img) => img !== null && img !== undefined)

    if (imagesToPreload.length > 0) {
      preloadImages(imagesToPreload as string[], {
        timeout: 5000,
        onProgress: (loaded, total) => {
          if (loaded === total) {
            logger.debug('Image list preload complete', { loaded, total })
          }
        },
      }).catch((error) => {
        logger.debug('Image list preload error', { error })
      })
    }
  }, [images, visibleIndices.size, preloadNext])

  if (images.length === 0) {
    return null
  }

  return (
    <div ref={containerRef} className={className}>
      {images.map((image, index) => {
        const isVisible = !lazyLoad || visibleIndices.has(index) || priority

        if (!isVisible) {
          // Render placeholder for lazy loading
          return (
            <div
              key={index}
              data-index={index}
              style={{
                width,
                height,
                backgroundColor: '#f3f4f6',
                display: 'inline-block',
              }}
              className="animate-pulse"
            />
          )
        }

        return (
          <OptimizedImage
            key={index}
            src={image}
            alt={`${alt} ${index + 1}`}
            width={width}
            height={height}
            priority={priority && index === 0}
            onLoad={() => onImageLoad?.(index)}
          />
        )
      })}
    </div>
  )
}

