/**
 * Batch Metadata Fetcher
 * Fetches metadata for multiple properties in parallel with caching
 */

import { fetchMetadataFromIPFS } from './image-utils-optimized'
import { logger } from './logger'

export interface BatchMetadataResult {
  uri: string
  metadata: any | null
  success: boolean
  error?: string
}

/**
 * Fetch metadata for multiple URIs in parallel
 * Uses Promise.allSettled to handle failures gracefully
 */
export async function fetchMultipleMetadata(
  uris: string[],
  options: {
    timeout?: number
    useCache?: boolean
    batchSize?: number // Process in batches to avoid overwhelming gateways
  } = {}
): Promise<BatchMetadataResult[]> {
  const { timeout = 10000, useCache = true, batchSize = 10 } = options

  if (uris.length === 0) {
    return []
  }

  logger.debug('Fetching metadata in batch', {
    count: uris.length,
    batchSize,
  })

  // Process in batches to avoid overwhelming gateways
  const results: BatchMetadataResult[] = []
  
  for (let i = 0; i < uris.length; i += batchSize) {
    const batch = uris.slice(i, i + batchSize)
    
    const batchResults = await Promise.allSettled(
      batch.map(async (uri) => {
        try {
          const metadata = await fetchMetadataFromIPFS(uri, {
            timeout,
            useCache,
          })
          return {
            uri,
            metadata,
            success: metadata !== null,
          } as BatchMetadataResult
        } catch (error) {
          logger.warn('Failed to fetch metadata in batch', {
            uri,
            error: error instanceof Error ? error.message : String(error),
          })
          return {
            uri,
            metadata: null,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          } as BatchMetadataResult
        }
      })
    )

    // Convert Promise.allSettled results to our format
    const formattedResults = batchResults.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value
      } else {
        return {
          uri: batch[index],
          metadata: null,
          success: false,
          error: result.reason?.message || 'Unknown error',
        } as BatchMetadataResult
      }
    })

    results.push(...formattedResults)

    // Small delay between batches to avoid rate limiting
    if (i + batchSize < uris.length) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  const successCount = results.filter((r) => r.success).length
  logger.debug('Batch metadata fetch complete', {
    total: uris.length,
    success: successCount,
    failed: uris.length - successCount,
  })

  return results
}

/**
 * Fetch metadata for properties with progress callback
 */
export async function fetchMultipleMetadataWithProgress(
  uris: string[],
  onProgress?: (loaded: number, total: number) => void,
  options: {
    timeout?: number
    useCache?: boolean
    batchSize?: number
  } = {}
): Promise<BatchMetadataResult[]> {
  const results: BatchMetadataResult[] = []
  const { batchSize = 10 } = options

  for (let i = 0; i < uris.length; i += batchSize) {
    const batch = uris.slice(i, i + batchSize)
    const batchResults = await fetchMultipleMetadata(batch, options)
    results.push(...batchResults)

    if (onProgress) {
      onProgress(results.length, uris.length)
    }
  }

  return results
}

