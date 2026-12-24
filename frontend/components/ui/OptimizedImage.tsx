/**
 * Optimized Image Component for IPFS Images
 * Uses Next.js Image with fallback gateways and error handling
 */

'use client'

import React, { useState, useMemo } from 'react'
import Image from 'next/image'
import { getImageUrl, getPlaceholderImage } from '@/lib/image-utils-optimized'
import { logger } from '@/lib/logger'

interface OptimizedImageProps {
  src: string | null | undefined
  alt: string
  width?: number
  height?: number
  fill?: boolean
  className?: string
  priority?: boolean
  sizes?: string
  onError?: () => void
  onLoad?: () => void
  placeholder?: 'blur' | 'empty'
  blurDataURL?: string
}

/**
 * Optimized Image component with IPFS gateway fallback
 */
export function OptimizedImage({
  src,
  alt,
  width,
  height,
  fill = false,
  className = '',
  priority = false,
  sizes,
  onError,
  onLoad,
  placeholder = 'empty',
  blurDataURL,
}: OptimizedImageProps) {
  const [imageSrc, setImageSrc] = useState<string>(() => {
    const url = getImageUrl(src)
    return url || getPlaceholderImage(width || 400, height || 300)
  })
  const [hasError, setHasError] = useState(false)
  const [gatewayIndex, setGatewayIndex] = useState(0)

  // Generate blur placeholder if not provided
  const defaultBlurDataURL = useMemo(() => {
    if (blurDataURL) return blurDataURL
    if (placeholder === 'blur') {
      return getPlaceholderImage(10, 10) // Tiny placeholder for blur effect
    }
    return undefined
  }, [blurDataURL, placeholder])

  const handleError = () => {
    if (hasError) {
      // Already tried fallback, use placeholder
      setImageSrc(getPlaceholderImage(width || 400, height || 300))
      onError?.()
      return
    }

    // Try next gateway
    const nextGatewayIndex = gatewayIndex + 1
    if (nextGatewayIndex < 5) {
      // Try up to 5 gateways
      setGatewayIndex(nextGatewayIndex)
      const fallbackUrl = getImageUrl(src, nextGatewayIndex)
      if (fallbackUrl && fallbackUrl !== imageSrc) {
        logger.debug('Trying fallback gateway', {
          original: imageSrc,
          fallback: fallbackUrl,
          gatewayIndex: nextGatewayIndex,
        })
        setImageSrc(fallbackUrl)
        setHasError(false) // Reset error state to try again
        return
      }
    }

    // All gateways failed, use placeholder
    setHasError(true)
    setImageSrc(getPlaceholderImage(width || 400, height || 300))
    onError?.()
  }

  const handleLoad = () => {
    onLoad?.()
  }

  // If no src, show placeholder immediately
  if (!src) {
    return (
      <div
        className={className}
        style={{
          width: fill ? '100%' : width,
          height: fill ? '100%' : height,
          backgroundColor: '#f3f4f6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span className="text-gray-400 text-sm">No Image</span>
      </div>
    )
  }

  const imageProps = {
    src: imageSrc,
    alt,
    className,
    onError: handleError,
    onLoad: handleLoad,
    priority,
    unoptimized: true, // IPFS images can't be optimized by Next.js
    ...(fill
      ? { fill: true }
      : {
          width: width || 400,
          height: height || 300,
        }),
    ...(sizes && { sizes }),
    ...(defaultBlurDataURL && placeholder === 'blur' && {
      placeholder: 'blur' as const,
      blurDataURL: defaultBlurDataURL,
    }),
  }

  return <Image {...imageProps} />
}

