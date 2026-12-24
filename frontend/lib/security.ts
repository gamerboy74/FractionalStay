/**
 * Security Utilities
 * Input sanitization, XSS prevention, and security helpers
 */

import { sanitizeHTMLWithDOMPurify } from './dompurify-client'

/**
 * Sanitize HTML content to prevent XSS attacks
 * Uses DOMPurify on client-side, basic sanitization on server-side
 * Falls back to basic sanitization if DOMPurify is not available
 */
export function sanitizeHTML(html: string): string {
  // Try DOMPurify first (client-side only)
  const purified = sanitizeHTMLWithDOMPurify(html)
  if (purified !== null) {
    return purified
  }

  // Fallback: Basic HTML sanitization (works on both server and client)
  return sanitizeString(html)
}

/**
 * Sanitize string input (remove potentially dangerous characters)
 * Enhanced version with more comprehensive sanitization
 */
export function sanitizeString(value: string): string {
  if (typeof value !== 'string') {
    return String(value)
  }

  return value
    .trim()
    // Remove HTML tags
    .replace(/<[^>]*>/g, '')
    // Remove script tags and content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove event handlers
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/on\w+\s*=\s*[^\s>]*/gi, '')
    // Remove javascript: protocol
    .replace(/javascript:/gi, '')
    // Remove data: protocol (except data:image for images)
    .replace(/data:(?!image\/)/gi, '')
    // Remove vbscript: protocol
    .replace(/vbscript:/gi, '')
    // Remove angle brackets
    .replace(/[<>]/g, '')
    // Remove null bytes
    .replace(/\0/g, '')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
}

/**
 * Sanitize object recursively
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const sanitized = {} as T

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key as keyof T] = sanitizeString(value) as T[keyof T]
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      sanitized[key as keyof T] = sanitizeObject(value) as T[keyof T]
    } else if (Array.isArray(value)) {
      sanitized[key as keyof T] = value.map((item) =>
        typeof item === 'string' ? sanitizeString(item) : item
      ) as T[keyof T]
    } else {
      sanitized[key as keyof T] = value
    }
  }

  return sanitized
}

/**
 * Validate and sanitize URL
 */
export function sanitizeURL(url: string): string | null {
  if (!url || typeof url !== 'string') {
    return null
  }

  try {
    const parsed = new URL(url)
    
    // Only allow http, https, and ipfs protocols
    if (!['http:', 'https:', 'ipfs:'].includes(parsed.protocol)) {
      return null
    }

    // Sanitize the URL
    return sanitizeString(parsed.toString())
  } catch {
    return null
  }
}

/**
 * Validate file type from MIME type
 */
export function validateFileType(
  file: File | { type: string; name: string },
  allowedTypes: string[]
): boolean {
  const mimeType = file.type
  const extension = file.name.split('.').pop()?.toLowerCase()

  // Check MIME type
  if (mimeType && allowedTypes.includes(mimeType)) {
    return true
  }

  // Check extension as fallback
  if (extension) {
    const extensionMap: Record<string, string[]> = {
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/webp': ['webp'],
      'image/gif': ['gif'],
      'application/pdf': ['pdf'],
      'text/plain': ['txt'],
    }

    for (const [type, extensions] of Object.entries(extensionMap)) {
      if (allowedTypes.includes(type) && extensions.includes(extension)) {
        return true
      }
    }
  }

  return false
}

/**
 * Validate file size
 */
export function validateFileSize(file: File, maxSizeBytes: number): boolean {
  return file.size <= maxSizeBytes
}

/**
 * Sanitize filename
 */
export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 255) // Limit length
}

/**
 * Validate JSON structure
 */
export function validateJSONStructure<T>(
  data: unknown,
  schema: (value: unknown) => value is T
): T | null {
  if (schema(data)) {
    return data
  }
  return null
}

/**
 * Generate CSRF token (for future use)
 */
export function generateCSRFToken(): string {
  const array = new Uint8Array(32)
  if (typeof window !== 'undefined' && window.crypto) {
    window.crypto.getRandomValues(array)
  } else {
    // Fallback for server-side
    const crypto = require('crypto')
    crypto.randomFillSync(array)
  }
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Validate request origin
 */
export function validateOrigin(origin: string | null, allowedOrigins: string[]): boolean {
  if (!origin) {
    return false
  }

  return allowedOrigins.some(allowed => {
    if (allowed === '*') {
      return true
    }
    if (allowed.includes('*')) {
      const pattern = new RegExp('^' + allowed.replace(/\*/g, '.*') + '$')
      return pattern.test(origin)
    }
    return origin === allowed
  })
}

/**
 * Rate limit key generator (for distributed rate limiting)
 */
export function generateRateLimitKey(
  identifier: string,
  route: string,
  method: string
): string {
  return `${method}:${route}:${identifier}`
}

