/**
 * Performance Monitoring Utilities
 * Track performance metrics, Web Vitals, and custom performance events
 */

import { logger } from './logger.enhanced'

/**
 * Performance metric tracker
 */
export class PerformanceTracker {
  private marks: Map<string, number> = new Map()
  private measures: Array<{ name: string; duration: number; start: number; end: number }> = []

  /**
   * Start timing an operation
   */
  start(name: string): void {
    if (typeof window !== 'undefined' && window.performance) {
      window.performance.mark(`${name}-start`)
    }
    this.marks.set(name, Date.now())
  }

  /**
   * End timing an operation and log the metric
   */
  end(name: string, meta?: Record<string, any>): number {
    const startTime = this.marks.get(name)
    if (!startTime) {
      logger.warn(`Performance mark "${name}" not found`)
      return 0
    }

    const duration = Date.now() - startTime
    this.marks.delete(name)

    if (typeof window !== 'undefined' && window.performance) {
      try {
        window.performance.mark(`${name}-end`)
        window.performance.measure(name, `${name}-start`, `${name}-end`)
        
        const measure = window.performance.getEntriesByName(name)[0]
        if (measure) {
          this.measures.push({
            name,
            duration: measure.duration,
            start: measure.startTime,
            end: measure.startTime + measure.duration,
          })
        }
      } catch (error) {
        // Fallback to manual timing
        logger.trackMetric(name, duration, meta)
      }
    } else {
      // Server-side: use manual timing
      logger.trackMetric(name, duration, meta)
    }

    logger.trackMetric(name, duration, meta)
    return duration
  }

  /**
   * Measure async operation
   */
  async measure<T>(
    name: string,
    operation: () => Promise<T>,
    meta?: Record<string, any>
  ): Promise<T> {
    this.start(name)
    try {
      const result = await operation()
      this.end(name, { ...meta, success: true })
      return result
    } catch (error) {
      this.end(name, { ...meta, success: false, error: error instanceof Error ? error.message : String(error) })
      throw error
    }
  }

  /**
   * Get all performance measures
   */
  getMeasures(): Array<{ name: string; duration: number; start: number; end: number }> {
    return [...this.measures]
  }

  /**
   * Clear all measures
   */
  clear(): void {
    this.marks.clear()
    this.measures = []
  }
}

export const performanceTracker = new PerformanceTracker()

/**
 * Track Web Vitals (if available)
 */
export function trackWebVitals() {
  if (typeof window === 'undefined') {
    return
  }

  // Track Largest Contentful Paint (LCP)
  if ('PerformanceObserver' in window) {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'largest-contentful-paint') {
            const lcp = entry as PerformanceEntry & { renderTime?: number; loadTime?: number }
            logger.trackMetric('web-vital-lcp', lcp.renderTime || lcp.loadTime || 0, {
              type: 'web-vital',
            })
          }
        }
      })
      observer.observe({ entryTypes: ['largest-contentful-paint'] })
    } catch (error) {
      // PerformanceObserver not supported
    }

    // Track First Input Delay (FID)
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'first-input') {
            const fid = entry as PerformanceEventTiming
            logger.trackMetric('web-vital-fid', fid.processingStart - fid.startTime, {
              type: 'web-vital',
            })
          }
        }
      })
      observer.observe({ entryTypes: ['first-input'] })
    } catch (error) {
      // PerformanceObserver not supported
    }

    // Track Cumulative Layout Shift (CLS)
    try {
      let clsValue = 0
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'layout-shift' && !(entry as any).hadRecentInput) {
            clsValue += (entry as any).value
          }
        }
        logger.trackMetric('web-vital-cls', clsValue, {
          type: 'web-vital',
        })
      })
      observer.observe({ entryTypes: ['layout-shift'] })
    } catch (error) {
      // PerformanceObserver not supported
    }
  }
}

/**
 * Track page load performance
 */
export function trackPageLoad() {
  if (typeof window === 'undefined' || !window.performance) {
    return
  }

  window.addEventListener('load', () => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
    
    if (navigation) {
      logger.trackMetric('page-load-dns', navigation.domainLookupEnd - navigation.domainLookupStart, {
        type: 'page-load',
        url: window.location.href,
      })
      
      logger.trackMetric('page-load-connect', navigation.connectEnd - navigation.connectStart, {
        type: 'page-load',
        url: window.location.href,
      })
      
      logger.trackMetric('page-load-response', navigation.responseEnd - navigation.requestStart, {
        type: 'page-load',
        url: window.location.href,
      })
      
      logger.trackMetric('page-load-dom', navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart, {
        type: 'page-load',
        url: window.location.href,
      })
      
      logger.trackMetric('page-load-total', navigation.loadEventEnd - navigation.fetchStart, {
        type: 'page-load',
        url: window.location.href,
      })
    }
  })
}

/**
 * Track API call performance
 */
export async function trackAPICall<T>(
  name: string,
  apiCall: () => Promise<T>
): Promise<T> {
  return performanceTracker.measure(`api-${name}`, apiCall, {
    type: 'api-call',
  })
}

/**
 * Track RPC call performance
 */
export async function trackRPCCall<T>(
  name: string,
  rpcCall: () => Promise<T>
): Promise<T> {
  return performanceTracker.measure(`rpc-${name}`, rpcCall, {
    type: 'rpc-call',
  })
}

/**
 * Track database query performance
 */
export async function trackDBQuery<T>(
  name: string,
  query: () => Promise<T>
): Promise<T> {
  return performanceTracker.measure(`db-${name}`, query, {
    type: 'db-query',
  })
}


