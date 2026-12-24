/**
 * Hook for optimized image handling with gateway fallback
 */

import { useState, useEffect, useCallback } from "react";
import {
  getImageUrl,
  fetchImageWithFallback,
} from "@/lib/image-utils-optimized";
import { logger } from "@/lib/logger";

export interface UseOptimizedImageOptions {
  preferredGateway?: number;
  enableFallback?: boolean;
  timeout?: number;
}

export interface UseOptimizedImageResult {
  imageUrl: string;
  isLoading: boolean;
  hasError: boolean;
  retry: () => void;
}

/**
 * Hook to get optimized image URL with automatic gateway fallback
 */
export function useOptimizedImage(
  imageHash: string | null | undefined,
  options: UseOptimizedImageOptions = {}
): UseOptimizedImageResult {
  const { preferredGateway, enableFallback = false, timeout = 5000 } = options;
  const [imageUrl, setImageUrl] = useState<string>(() => {
    return getImageUrl(imageHash || "", preferredGateway);
  });
  const [isLoading, setIsLoading] = useState(enableFallback);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const loadImage = useCallback(async () => {
    if (!imageHash) {
      setImageUrl("");
      setIsLoading(false);
      return;
    }

    if (!enableFallback) {
      // Simple case - just get URL
      const url = getImageUrl(imageHash, preferredGateway);
      setImageUrl(url);
      setIsLoading(false);
      return;
    }

    // Advanced case - try fetching with fallback
    setIsLoading(true);
    setHasError(false);

    try {
      const result = await fetchImageWithFallback(imageHash, {
        timeout,
        retries: 3,
        onProgress: (gateway, attempt) => {
          logger.debug("Trying image gateway", { gateway, attempt, imageHash });
        },
      });

      if (result) {
        setImageUrl(result.url);
        setHasError(false);
        logger.debug("Image loaded successfully", {
          imageHash,
          gateway: result.gateway,
        });
      } else {
        setHasError(true);
        // Fallback to primary gateway URL anyway
        setImageUrl(getImageUrl(imageHash, preferredGateway));
        logger.warn("All gateways failed, using primary URL", { imageHash });
      }
    } catch (error) {
      setHasError(true);
      setImageUrl(getImageUrl(imageHash, preferredGateway));
      logger.warn("Image fetch error", {
        imageHash,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsLoading(false);
    }
  }, [imageHash, preferredGateway, enableFallback, timeout]);

  useEffect(() => {
    loadImage();
  }, [loadImage, retryCount]);

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  return {
    imageUrl,
    isLoading,
    hasError,
    retry,
  };
}
