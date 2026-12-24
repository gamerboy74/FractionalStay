/**
 * Enhanced Logger with Structured Logging and Error Tracking
 * Supports remote logging, performance metrics, and error tracking services
 */

type LogLevel = 'error' | 'warn' | 'info' | 'debug'

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  meta?: Record<string, any>
  userId?: string
  sessionId?: string
  requestId?: string
  userAgent?: string
  url?: string
}

interface PerformanceMetric {
  name: string
  duration: number
  timestamp: string
  meta?: Record<string, any>
}

interface ErrorContext {
  error: Error
  context?: Record<string, any>
  userId?: string
  sessionId?: string
  url?: string
  userAgent?: string
}

class EnhancedLogger {
  private logLevel: LogLevel
  private sessionId: string
  private metrics: PerformanceMetric[] = []
  private errorQueue: ErrorContext[] = []
  private readonly MAX_QUEUE_SIZE = 100

  constructor() {
    // In production, only log errors and warnings
    this.logLevel = (process.env.NEXT_PUBLIC_LOG_LEVEL as LogLevel) || 
      (process.env.NODE_ENV === 'production' ? 'warn' : 'debug')
    
    // Generate session ID for tracking
    this.sessionId = this.generateSessionId()

    // Flush metrics and errors periodically
    if (typeof window !== 'undefined') {
      setInterval(() => this.flushMetrics(), 30000) // Every 30 seconds
      setInterval(() => this.flushErrors(), 60000) // Every 60 seconds
    }
  }

  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['error', 'warn', 'info', 'debug']
    return levels.indexOf(level) <= levels.indexOf(this.logLevel)
  }

  private createLogEntry(
    level: LogLevel,
    message: string,
    meta?: Record<string, any>
  ): LogEntry {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      meta,
      sessionId: this.sessionId,
    }

    // Add browser context if available
    if (typeof window !== 'undefined') {
      entry.url = window.location.href
      entry.userAgent = navigator.userAgent
    }

    return entry
  }

  private formatMessage(entry: LogEntry): string {
    let formatted = `[${entry.timestamp}] [${entry.level.toUpperCase()}] ${entry.message}`
    if (entry.meta && Object.keys(entry.meta).length > 0) {
      formatted += ` ${JSON.stringify(entry.meta)}`
    }
    return formatted
  }

  /**
   * Send log entry to remote logging service (if configured)
   */
  private async sendToRemoteLogging(entry: LogEntry): Promise<void> {
    // Only in production and if endpoint is configured
    if (process.env.NODE_ENV !== 'production' || !process.env.NEXT_PUBLIC_LOGGING_ENDPOINT) {
      return
    }

    try {
      await fetch(process.env.NEXT_PUBLIC_LOGGING_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        keepalive: true, // Don't block page unload
      }).catch(() => {
        // Silently fail - don't break the app
      })
    } catch {
      // Silently fail
    }
  }

  /**
   * Send error to error tracking service (if configured)
   */
  private async sendToErrorTracking(context: ErrorContext): Promise<void> {
    // Use default endpoint if not configured
    const endpoint = process.env.NEXT_PUBLIC_ERROR_TRACKING_ENDPOINT || '/api/monitoring/errors'

    try {
      const errorData = {
        message: context.error.message,
        stack: context.error.stack,
        name: context.error.name,
        timestamp: new Date().toISOString(),
        sessionId: this.sessionId,
        context: context.context,
        userId: context.userId,
        url: context.url,
        userAgent: context.userAgent,
        severity: this.getErrorSeverity(context.error, context.context),
      }

      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorData),
        keepalive: true,
      }).catch(() => {
        // Silently fail
      })
    } catch {
      // Silently fail
    }
  }

  /**
   * Determine error severity
   */
  private getErrorSeverity(error: Error, context?: Record<string, any>): 'low' | 'medium' | 'high' | 'critical' {
    // Critical: Network errors, authentication failures
    if (
      error.message.includes('Network') ||
      error.message.includes('Failed to fetch') ||
      error.message.includes('Unauthorized') ||
      error.message.includes('Forbidden')
    ) {
      return 'critical'
    }

    // High: Database errors, contract errors
    if (
      error.message.includes('Database') ||
      error.message.includes('Contract') ||
      error.message.includes('Transaction failed')
    ) {
      return 'high'
    }

    // Medium: Validation errors, rate limiting
    if (
      error.message.includes('Validation') ||
      error.message.includes('Rate limit') ||
      error.message.includes('Invalid')
    ) {
      return 'medium'
    }

    // Low: Everything else
    return 'low'
  }

  error(message: string, error?: Error | unknown, meta?: Record<string, any>) {
    if (!this.shouldLog('error')) return

    const errorObj = error instanceof Error ? error : new Error(String(error))
    const entry = this.createLogEntry('error', message, {
      ...meta,
      error: {
        message: errorObj.message,
        stack: errorObj.stack,
        name: errorObj.name,
      },
    })

    console.error(this.formatMessage(entry))

    // Queue error for tracking
    if (this.errorQueue.length < this.MAX_QUEUE_SIZE) {
      this.errorQueue.push({
        error: errorObj,
        context: meta,
        sessionId: this.sessionId,
        url: entry.url,
        userAgent: entry.userAgent,
      })
    }

    // Send to remote logging
    this.sendToRemoteLogging(entry).catch(() => {
      // Silently fail
    })
  }

  warn(message: string, meta?: Record<string, any>) {
    if (!this.shouldLog('warn')) return
    const entry = this.createLogEntry('warn', message, meta)
    console.warn(this.formatMessage(entry))
    this.sendToRemoteLogging(entry).catch(() => {})
  }

  info(message: string, meta?: Record<string, any>) {
    if (!this.shouldLog('info')) return
    const entry = this.createLogEntry('info', message, meta)
    console.info(this.formatMessage(entry))
    this.sendToRemoteLogging(entry).catch(() => {})
  }

  debug(message: string, meta?: Record<string, any>) {
    if (!this.shouldLog('debug')) return
    const entry = this.createLogEntry('debug', message, meta)
    console.debug(this.formatMessage(entry))
  }

  /**
   * Track performance metric
   */
  trackMetric(name: string, duration: number, meta?: Record<string, any>) {
    const metric: PerformanceMetric = {
      name,
      duration,
      timestamp: new Date().toISOString(),
      meta: {
        ...meta,
        sessionId: this.sessionId,
      },
    }

    this.metrics.push(metric)

    // Keep only last 1000 metrics
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000)
    }

    // Log if significant
    if (duration > 1000) {
      this.warn(`Slow operation: ${name}`, { duration, ...meta })
    }
  }

  /**
   * Flush metrics to remote service
   */
  private async flushMetrics(): Promise<void> {
    if (this.metrics.length === 0) {
      return
    }

    const metricsToSend = [...this.metrics]
    this.metrics = []

    // Use default endpoint if not configured
    const endpoint = process.env.NEXT_PUBLIC_METRICS_ENDPOINT || '/api/monitoring/metrics'

    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.sessionId,
          metrics: metricsToSend,
        }),
        keepalive: true,
      }).catch(() => {})
    } catch {
      // Silently fail
    }
  }

  /**
   * Flush errors to error tracking service
   */
  private async flushErrors(): Promise<void> {
    if (this.errorQueue.length === 0) {
      return
    }

    const errorsToSend = [...this.errorQueue]
    this.errorQueue = []

    for (const errorContext of errorsToSend) {
      await this.sendToErrorTracking(errorContext)
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetric[] {
    return [...this.metrics]
  }

  /**
   * Get session ID
   */
  getSessionId(): string {
    return this.sessionId
  }
}

export const logger = new EnhancedLogger()

