/**
 * Unified Image URL Helper Functions
 * Handles both Supabase Storage URLs and IPFS URLs with backward compatibility
 * 
 * This module provides utilities to:
 * - Detect URL types (Supabase vs IPFS)
 * - Convert URLs to display-ready formats
 * - Maintain backward compatibility with existing IPFS URLs
 */

import { getImageUrl as getIPFSImageUrl } from './image-utils-optimized';
import { logger } from './logger';
import { config } from './env-validator';

// Supabase URL patterns
const SUPABASE_URL_PATTERN = /https?:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\//;

/**
 * Check if a URL is a Supabase Storage URL
 */
export function isSupabaseUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  
  // Check for Supabase storage URL pattern
  if (SUPABASE_URL_PATTERN.test(url)) {
    return true;
  }
  
  // Also check if it contains the Supabase project URL
  const supabaseUrl = config.supabase.url;
  if (supabaseUrl && url.includes(supabaseUrl)) {
    return true;
  }
  
  return false;
}

/**
 * Check if a URL is an IPFS URL (ipfs:// or IPFS hash)
 */
export function isIPFSUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  
  // Check for ipfs:// protocol
  if (url.startsWith('ipfs://')) {
    return true;
  }
  
  // Check if it's just an IPFS hash (starts with Qm, bafy, bafk)
  if (/^(Qm|bafy|bafk)[a-zA-Z0-9]{40,}$/.test(url)) {
    return true;
  }
  
  // Check if it's an IPFS gateway URL
  if (/https?:\/\/.*\/ipfs\/(Qm|bafy|bafk)/.test(url)) {
    return true;
  }
  
  return false;
}

/**
 * Check if a URL is a regular HTTP/HTTPS URL (not IPFS or Supabase)
 */
export function isRegularUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  
  if (url.startsWith('http://') || url.startsWith('https://')) {
    // If it's not Supabase or IPFS, it's a regular URL
    return !isSupabaseUrl(url) && !isIPFSUrl(url);
  }
  
  return false;
}

/**
 * Get the type of image URL
 */
export function getImageUrlType(url: string | null | undefined): 'supabase' | 'ipfs' | 'regular' | 'unknown' {
  if (!url) return 'unknown';
  
  if (isSupabaseUrl(url)) return 'supabase';
  if (isIPFSUrl(url)) return 'ipfs';
  if (isRegularUrl(url)) return 'regular';
  
  return 'unknown';
}

/**
 * Get a display-ready image URL from any source
 * Handles Supabase URLs, IPFS URLs, and regular URLs
 * 
 * @param url - Image URL (can be Supabase, IPFS, or regular HTTP)
 * @param options - Options for IPFS gateway selection
 * @returns Display-ready URL
 */
export function getImageUrl(
  url: string | null | undefined,
  options?: {
    preferredGateway?: number;
  }
): string {
  if (!url) return '';
  
  // If it's already a full HTTPS URL (Supabase or regular), return as-is
  if (url.startsWith('https://')) {
    return url;
  }
  
  // If it's HTTP (unlikely but possible), convert to HTTPS if it's Supabase
  if (url.startsWith('http://')) {
    // Convert Supabase HTTP to HTTPS
    if (isSupabaseUrl(url)) {
      return url.replace('http://', 'https://');
    }
    return url;
  }
  
  // Handle IPFS URLs using existing function
  if (isIPFSUrl(url)) {
    return getIPFSImageUrl(url, options?.preferredGateway);
  }
  
  // Unknown format, return empty string
  logger.warn('Unknown image URL format', { url });
  return '';
}

/**
 * Get multiple image URLs from an array
 * Handles mixed arrays of Supabase and IPFS URLs
 */
export function getImageUrls(
  urls: (string | null | undefined)[] | null | undefined,
  options?: {
    preferredGateway?: number;
  }
): string[] {
  if (!urls || !Array.isArray(urls)) {
    return [];
  }
  
  return urls
    .map((url) => getImageUrl(url, options))
    .filter((url) => url !== '');
}

/**
 * Extract Supabase storage path from a Supabase URL
 * Useful for file management operations
 */
export function extractSupabasePath(url: string): string | null {
  if (!isSupabaseUrl(url)) {
    return null;
  }
  
  try {
    // Supabase URLs format: https://{project}.supabase.co/storage/v1/object/public/{bucket}/{path}
    const match = url.match(/\/storage\/v1\/object\/public\/([^?]+)/);
    if (match && match[1]) {
      // Remove bucket name from path (first segment)
      const parts = match[1].split('/');
      if (parts.length > 1) {
        return parts.slice(1).join('/');
      }
      return match[1];
    }
  } catch (error) {
    logger.error('Failed to extract Supabase path', error, { url });
  }
  
  return null;
}

/**
 * Extract IPFS hash from an IPFS URL
 * Useful for verification or fallback operations
 */
export function extractIPFSHash(url: string): string | null {
  if (!isIPFSUrl(url)) {
    return null;
  }
  
  try {
    // Remove ipfs:// prefix
    if (url.startsWith('ipfs://')) {
      return url.replace('ipfs://', '');
    }
    
    // Extract from gateway URL
    const match = url.match(/\/ipfs\/([a-zA-Z0-9]+)/);
    if (match && match[1]) {
      return match[1];
    }
    
    // If it's just a hash, return as-is
    if (/^(Qm|bafy|bafk)[a-zA-Z0-9]{40,}$/.test(url)) {
      return url;
    }
  } catch (error) {
    logger.error('Failed to extract IPFS hash', error, { url });
  }
  
  return null;
}

/**
 * Validate that an image URL is accessible
 * Works with both Supabase and IPFS URLs
 */
export async function validateImageUrl(
  url: string,
  options?: {
    timeout?: number;
    useCache?: boolean;
  }
): Promise<boolean> {
  if (!url) return false;
  
  const displayUrl = getImageUrl(url);
  if (!displayUrl) return false;
  
  try {
    const controller = new AbortController();
    const timeout = options?.timeout || 5000;
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    const response = await fetch(displayUrl, {
      method: 'HEAD',
      signal: controller.signal,
      cache: 'force-cache',
    });
    
    clearTimeout(timeoutId);
    return response.ok;
  } catch (error) {
    logger.debug('Image URL validation failed', { url, error });
    return false;
  }
}

/**
 * Get statistics about URL types in an array
 * Useful for analytics or migration purposes
 */
export function getUrlTypeStats(
  urls: (string | null | undefined)[]
): {
  supabase: number;
  ipfs: number;
  regular: number;
  unknown: number;
  total: number;
} {
  const stats = {
    supabase: 0,
    ipfs: 0,
    regular: 0,
    unknown: 0,
    total: 0,
  };
  
  urls.forEach((url) => {
    if (!url) {
      stats.unknown++;
      return;
    }
    
    const type = getImageUrlType(url);
    stats[type]++;
    stats.total++;
  });
  
  return stats;
}

/**
 * Backward compatibility: Export the main function as default
 */
export default getImageUrl;

