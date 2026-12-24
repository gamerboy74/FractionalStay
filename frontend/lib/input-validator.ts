/**
 * Input Validation Utilities
 * Validates and sanitizes user inputs for API routes
 */

import { isAddress } from 'viem';
import { NextResponse } from 'next/server';
import { handleValidationError } from './api-errors';

/**
 * Validate and parse limit query parameter
 * @param limitStr - Limit string from query params
 * @param defaultLimit - Default limit if not provided
 * @param maxLimit - Maximum allowed limit
 * @returns Validated limit number
 */
export function validateLimit(
  limitStr: string | null,
  defaultLimit: number = 50,
  maxLimit: number = 100
): number {
  if (!limitStr) {
    return defaultLimit;
  }

  const limit = parseInt(limitStr, 10);

  if (isNaN(limit)) {
    throw new Error(`Invalid limit format: ${limitStr}`);
  }

  if (limit < 1) {
    return 1;
  }

  if (limit > maxLimit) {
    return maxLimit;
  }

  return limit;
}

/**
 * Validate and parse offset query parameter
 * @param offsetStr - Offset string from query params
 * @returns Validated offset number (>= 0)
 */
export function validateOffset(offsetStr: string | null): number {
  if (!offsetStr) {
    return 0;
  }

  const offset = parseInt(offsetStr, 10);

  if (isNaN(offset)) {
    throw new Error(`Invalid offset format: ${offsetStr}`);
  }

  return Math.max(0, offset);
}

/**
 * Validate wallet address format (API-friendly - returns NextResponse on error)
 * @param address - Wallet address to validate
 * @param fieldName - Field name for error messages (optional)
 * @returns Validated normalized address or NextResponse error
 */
export function validateWalletAddress(
  address: string | null | undefined,
  fieldName: string = 'Wallet address'
): string | NextResponse {
  try {
    if (!address) {
      throw new Error(`${fieldName} is required`);
    }

    const normalized = address.toLowerCase().trim();

    if (!isAddress(normalized)) {
      throw new Error(`Invalid ${fieldName} format: ${address}`);
    }

    return normalized;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return handleValidationError(errorMessage, fieldName);
  }
}

/**
 * Validate property type enum
 * @param propertyType - Property type to validate
 * @returns Validated property type in uppercase
 */
export function validatePropertyType(propertyType: string | null | undefined): string {
  const validTypes = ['APARTMENT', 'VILLA', 'LAND', 'COMMERCIAL'];

  if (!propertyType) {
    throw new Error('Property type is required');
  }

  const normalized = propertyType.toUpperCase().trim();

  if (!validTypes.includes(normalized)) {
    throw new Error(
      `Invalid property type: ${propertyType}. Must be one of: ${validTypes.join(', ')}`
    );
  }

  return normalized;
}

/**
 * Validate property status enum
 * @param status - Status to validate
 * @param defaultStatus - Default status if not provided
 * @returns Validated status in uppercase
 */
export function validatePropertyStatus(
  status: string | null | undefined,
  defaultStatus: string = 'DRAFT'
): string {
  const validStatuses = ['DRAFT', 'ACTIVE', 'SOLD', 'DELISTED'];

  const normalized = status ? status.toUpperCase().trim() : defaultStatus;

  if (!validStatuses.includes(normalized)) {
    throw new Error(
      `Invalid status: ${status}. Must be one of: ${validStatuses.join(', ')}`
    );
  }

  return normalized;
}

/**
 * Validate enum value (API-friendly - returns NextResponse on error)
 * @param value - Value to validate
 * @param fieldName - Field name for error messages
 * @param validValues - Array of valid enum values
 * @returns Validated value or NextResponse error
 */
export function validateEnum(
  value: string | null | undefined,
  fieldName: string,
  validValues: string[]
): string | NextResponse {
  try {
    if (!value) {
      throw new Error(`${fieldName} is required`);
    }

    const normalized = value.toUpperCase().trim();

    if (!validValues.includes(normalized)) {
      throw new Error(
        `Invalid ${fieldName}: ${value}. Must be one of: ${validValues.join(', ')}`
      );
    }

    return normalized;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return handleValidationError(errorMessage, fieldName);
  }
}

/**
 * Validate numeric input (API-friendly - returns NextResponse on error)
 * Supports call pattern: validateNumber(value, fieldName, min, max?)
 * @param value - Value to validate
 * @param fieldName - Field name for error messages
 * @param min - Minimum value (optional, defaults to 0)
 * @param max - Maximum value (optional, defaults to Infinity)
 * @returns Validated number or NextResponse error
 */
export function validateNumber(
  value: string | number | null | undefined,
  fieldName: string,
  min: number = 0,
  max: number = Infinity
): number | NextResponse {
  try {
    if (value === null || value === undefined) {
      throw new Error(`${fieldName} is required`);
    }

    const num = typeof value === 'string' ? parseFloat(value) : value;

    if (isNaN(num)) {
      throw new Error(`Invalid ${fieldName} format: ${value}`);
    }

    if (num < min) {
      throw new Error(`${fieldName} must be at least ${min}`);
    }

    if (num > max) {
      throw new Error(`${fieldName} must be at most ${max}`);
    }

    return num;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return handleValidationError(errorMessage, fieldName);
  }
}

/**
 * Validate integer input (API-friendly - returns NextResponse on error)
 * @param value - Value to validate
 * @param fieldName - Field name for error messages
 * @param min - Minimum value (optional, defaults to 0)
 * @param max - Maximum value (optional, defaults to Infinity)
 * @returns Validated integer or NextResponse error
 */
export function validateInteger(
  value: string | number | null | undefined,
  fieldName: string = 'Integer',
  min: number = 0,
  max: number = Infinity
): number | NextResponse {
  const numResult = validateNumber(value, fieldName, min, max);

  if (numResult instanceof NextResponse) {
    return numResult;
  }

  if (!Number.isInteger(numResult)) {
    return handleValidationError(`${fieldName} must be an integer`, fieldName);
  }

  return numResult;
}

/**
 * Validate string input
 * @param value - String to validate
 * @param minLength - Minimum length (optional)
 * @param maxLength - Maximum length (optional)
 * @param fieldName - Field name for error messages
 * @returns Validated and trimmed string
 */
export function validateString(
  value: string | null | undefined,
  minLength?: number,
  maxLength?: number,
  fieldName: string = 'String'
): string {
  if (!value) {
    throw new Error(`${fieldName} is required`);
  }

  const trimmed = value.trim();

  if (minLength !== undefined && trimmed.length < minLength) {
    throw new Error(`${fieldName} must be at least ${minLength} characters`);
  }

  if (maxLength !== undefined && trimmed.length > maxLength) {
    throw new Error(`${fieldName} must be at most ${maxLength} characters`);
  }

  return trimmed;
}

/**
 * Validate email format
 * @param email - Email to validate
 * @returns Validated email
 */
export function validateEmail(email: string | null | undefined): string {
  if (!email) {
    throw new Error('Email is required');
  }

  const trimmed = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(trimmed)) {
    throw new Error(`Invalid email format: ${email}`);
  }

  return trimmed;
}

/**
 * Sanitize string input (remove potentially dangerous characters)
 * Enhanced version with comprehensive sanitization
 * @param value - String to sanitize
 * @returns Sanitized string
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
 * Validate token ID
 * @param tokenId - Token ID to validate
 * @returns Validated token ID as number
 */
export function validateTokenId(tokenId: string | number | null | undefined): number {
  if (tokenId === null || tokenId === undefined) {
    throw new Error('Token ID is required');
  }

  const num = typeof tokenId === 'string' ? parseInt(tokenId, 10) : Number(tokenId);

  if (isNaN(num)) {
    throw new Error(`Invalid token ID format: ${tokenId}`);
  }

  if (num < 0) {
    throw new Error('Token ID must be non-negative');
  }

  if (!Number.isInteger(num)) {
    throw new Error('Token ID must be an integer');
  }

  return num;
}

/**
 * Validate pagination parameters
 * @param limitStr - Limit string
 * @param offsetStr - Offset string
 * @returns Object with validated limit and offset
 */
export function validatePagination(
  limitStr: string | null,
  offsetStr: string | null,
  defaultLimit: number = 50,
  maxLimit: number = 100
): { limit: number; offset: number } {
  return {
    limit: validateLimit(limitStr, defaultLimit, maxLimit),
    offset: validateOffset(offsetStr),
  };
}

