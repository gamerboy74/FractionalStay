/**
 * FractionalStay Enterprise Structured Logger
 * 
 * Provides tagged logging, log-level filtering, PII sanitization,
 * performance timers, and standardized diagnostic payloads.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const CURRENT_LOG_LEVEL: LogLevel =
  process.env.NODE_ENV === "production" ? "info" : "debug";

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "secret",
  "authorization",
  "apikey",
  "api_key",
  "cardnumber",
  "cvv",
  "stripe_secret",
]);

/**
 * Sanitizes object keys to prevent accidental logging of secrets or payment tokens
 */
function sanitizePayload(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;

  if (Array.isArray(data)) {
    return data.map(sanitizePayload);
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizePayload(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

class Logger {
  private moduleName?: string;
  private timers = new Map<string, number>();

  constructor(moduleName?: string) {
    this.moduleName = moduleName;
  }

  /**
   * Create a child logger scoped to a specific subsystem or component
   */
  child(moduleName: string): Logger {
    const combinedName = this.moduleName
      ? `${this.moduleName}:${moduleName}`
      : moduleName;
    return new Logger(combinedName);
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_PRIORITY[level] >= LOG_PRIORITY[CURRENT_LOG_LEVEL];
  }

  private formatMessage(level: LogLevel, message: string): string {
    const timestamp = new Date().toISOString();
    const prefix = this.moduleName ? `[${this.moduleName}]` : "[App]";
    return `${timestamp} ${level.toUpperCase()} ${prefix} ${message}`;
  }

  debug(message: string, context?: unknown) {
    if (!this.shouldLog("debug")) return;
    const formatted = this.formatMessage("debug", message);
    if (context !== undefined) {
      console.debug(formatted, sanitizePayload(context));
    } else {
      console.debug(formatted);
    }
  }

  info(message: string, context?: unknown) {
    if (!this.shouldLog("info")) return;
    const formatted = this.formatMessage("info", message);
    if (context !== undefined) {
      console.info(formatted, sanitizePayload(context));
    } else {
      console.info(formatted);
    }
  }

  warn(message: string, context?: unknown) {
    if (!this.shouldLog("warn")) return;
    const formatted = this.formatMessage("warn", message);
    if (context !== undefined) {
      console.warn(formatted, sanitizePayload(context));
    } else {
      console.warn(formatted);
    }
  }

  error(message: string, error?: unknown, context?: unknown) {
    if (!this.shouldLog("error")) return;
    const formatted = this.formatMessage("error", message);
    console.error(formatted, {
      error: error instanceof Error ? { message: error.message, stack: error.stack } : error,
      context: sanitizePayload(context),
    });
  }

  /**
   * Start a performance measurement timer
   */
  time(label: string) {
    this.timers.set(label, performance.now());
  }

  /**
   * End a performance measurement timer and log duration
   */
  timeEnd(label: string, context?: unknown) {
    const start = this.timers.get(label);
    if (start === undefined) return;
    this.timers.delete(label);
    const durationMs = (performance.now() - start).toFixed(2);
    this.info(`[Timer] ${label}: ${durationMs}ms`, context);
  }
}

export const logger = new Logger("FractionalStay");
