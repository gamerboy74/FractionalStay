/**
 * Client-side DOMPurify wrapper
 * Only loads DOMPurify on the client side to avoid server-side issues
 */

let DOMPurifyInstance: any = null
let DOMPurifyPromise: Promise<any> | null = null

/**
 * Get DOMPurify instance (client-side only)
 * Uses dynamic import to prevent server-side bundling
 */
async function getDOMPurify(): Promise<any> {
  // Server-side: return null immediately
  if (typeof window === 'undefined') {
    return null
  }

  // If already loaded, return it
  if (DOMPurifyInstance) {
    return DOMPurifyInstance
  }

  // If already loading, wait for it
  if (DOMPurifyPromise) {
    return DOMPurifyPromise
  }

  // Start loading DOMPurify
  DOMPurifyPromise = (async () => {
    try {
      // Use dynamic import to prevent server-side bundling
      const DOMPurify = await import('isomorphic-dompurify')
      DOMPurifyInstance = DOMPurify.default || DOMPurify
      return DOMPurifyInstance
    } catch (error) {
      // DOMPurify not available
      DOMPurifyPromise = null
      return null
    }
  })()

  return DOMPurifyPromise
}

/**
 * Sanitize HTML using DOMPurify (client-side only)
 * Returns null on server-side or if DOMPurify is not available
 */
export function sanitizeHTMLWithDOMPurify(html: string): string | null {
  // Server-side: return null (will use fallback in security.ts)
  if (typeof window === 'undefined') {
    return null
  }

  // Client-side: try to use DOMPurify synchronously if available
  // Otherwise return null to use fallback
  if (!DOMPurifyInstance) {
    // DOMPurify not loaded yet, return null to use fallback
    // The async version will be used when DOMPurify is loaded
    return null
  }

  try {
    if (typeof DOMPurifyInstance.sanitize === 'function') {
      return DOMPurifyInstance.sanitize(html, {
        ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'br'],
        ALLOWED_ATTR: ['href', 'target'],
      })
    }
  } catch (error) {
    // Error sanitizing, return null to use fallback
  }

  return null
}

/**
 * Sanitize HTML using DOMPurify (async version)
 * Use this when you can handle async operations
 */
export async function sanitizeHTMLWithDOMPurifyAsync(html: string): Promise<string | null> {
  // Server-side: return null
  if (typeof window === 'undefined') {
    return null
  }

  const DOMPurify = await getDOMPurify()
  
  if (!DOMPurify || typeof DOMPurify.sanitize !== 'function') {
    return null
  }

  try {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'br'],
      ALLOWED_ATTR: ['href', 'target'],
    })
  } catch (error) {
    return null
  }
}

