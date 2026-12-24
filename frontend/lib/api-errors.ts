/**
 * API Error Utilities
 * Standardized error handling for API routes
 */

import { NextResponse } from "next/server";
import { logger } from "./logger";
import { getNoCacheHeaders } from "./api-utils";

export interface ApiError {
  error: string;
  details?: string;
  code?: string;
  timestamp?: string;
}

/**
 * Create standardized error response
 */
export function createErrorResponse(
  error: string,
  status: number = 500,
  details?: string,
  code?: string
): NextResponse<ApiError> {
  const errorResponse: ApiError = {
    error,
    timestamp: new Date().toISOString(),
  };

  if (details) {
    errorResponse.details = details;
  }

  if (code) {
    errorResponse.code = code;
  }

  // Log error for monitoring
  logger.error("API Error", { error, status, details, code });

  return NextResponse.json(errorResponse, {
    status,
    headers: getNoCacheHeaders(),
  });
}

/**
 * Handle database errors with standardized responses
 */
export function handleDatabaseError(error: any, context?: string): NextResponse<ApiError> {
  logger.error(`Database error${context ? ` in ${context}` : ""}`, error);

  // Handle common Supabase errors
  if (error?.code === "PGRST116") {
    return createErrorResponse("Resource not found", 404, error.message, "NOT_FOUND");
  }

  if (error?.code === "23505") {
    return createErrorResponse("Duplicate entry", 409, error.message, "DUPLICATE");
  }

  if (error?.code === "23503") {
    return createErrorResponse("Foreign key violation", 400, error.message, "FOREIGN_KEY");
  }

  // Generic database error
  return createErrorResponse(
    "Database error",
    500,
    process.env.NODE_ENV === "development" ? error.message : undefined,
    "DATABASE_ERROR"
  );
}

/**
 * Handle validation errors
 */
export function handleValidationError(
  message: string,
  field?: string
): NextResponse<ApiError> {
  return createErrorResponse(
    "Validation error",
    400,
    field ? `${field}: ${message}` : message,
    "VALIDATION_ERROR"
  );
}

/**
 * Handle authentication/authorization errors
 */
export function handleAuthError(message: string = "Unauthorized"): NextResponse<ApiError> {
  return createErrorResponse(message, 401, undefined, "UNAUTHORIZED");
}

/**
 * Handle not found errors
 */
export function handleNotFoundError(resource: string = "Resource"): NextResponse<ApiError> {
  return createErrorResponse(`${resource} not found`, 404, undefined, "NOT_FOUND");
}

/**
 * Sanitize error messages to prevent information leakage
 * Removes sensitive information and stack traces in production
 * @param error - Error object or error message
 * @param includeDetails - Whether to include detailed error info (development only)
 * @returns Sanitized error message safe for client consumption
 */
export function sanitizeError(
  error: unknown,
  includeDetails: boolean = false
): string {
  const isDevelopment = process.env.NODE_ENV === "development";
  
  // If it's a string, return it (but sanitize if needed)
  if (typeof error === "string") {
    return error;
  }

  // If it's an Error object
  if (error instanceof Error) {
    // In production, only return generic messages
    if (!isDevelopment && !includeDetails) {
      // Map common error types to user-friendly messages
      if (error.message.includes("ECONNREFUSED") || error.message.includes("ENOTFOUND")) {
        return "Network error. Please check your connection and try again.";
      }
      
      if (error.message.includes("timeout")) {
        return "Request timed out. Please try again.";
      }
      
      if (error.message.includes("validation") || error.message.includes("invalid")) {
        return "Invalid input. Please check your data and try again.";
      }
      
      if (error.message.includes("unauthorized") || error.message.includes("forbidden")) {
        return "You don't have permission to perform this action.";
      }
      
      // Generic error message for production
      return "An error occurred. Please try again later.";
    }
    
    // In development, return the actual error message
    return error.message;
  }

  // For unknown error types
  if (isDevelopment) {
    return String(error);
  }
  
  return "An unexpected error occurred. Please try again later.";
}

/**
 * Sanitize error details (for logging only, not for clients)
 * @param error - Error object
 * @returns Object with sanitized error details
 */
export function sanitizeErrorForLogging(error: unknown): {
  message: string;
  stack?: string;
  name?: string;
  cause?: unknown;
} {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
      name: error.name,
      cause: error.cause,
    };
  }
  
  return {
    message: String(error),
  };
}

