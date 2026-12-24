/**
 * Authentication and Authorization Middleware
 * Verifies wallet signatures and checks user roles for API routes
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyMessage, isAddress } from 'viem';
import { logger } from './logger.enhanced';
import { handleAuthError } from './api-errors';
import { supabaseAdmin } from './supabase';

export type UserRole = 'CLIENT' | 'SELLER' | 'ADMIN';

export interface AuthResult {
  success: boolean;
  walletAddress?: string;
  role?: UserRole;
  error?: string;
}

export interface AuthRequest {
  walletAddress: string;
  signature: string;
  message: string;
  timestamp?: number;
}

/**
 * Verify a wallet signature
 * @param walletAddress - The wallet address that signed the message
 * @param message - The original message that was signed
 * @param signature - The signature to verify
 * @returns true if signature is valid
 */
export async function verifyWalletSignature(
  walletAddress: string,
  message: string,
  signature: string
): Promise<boolean> {
  try {
    // Validate address format
    if (!isAddress(walletAddress)) {
      logger.warn('Invalid wallet address format', { walletAddress });
      return false;
    }

    // Verify the signature
    logger.debug('Verifying signature', {
      walletAddress,
      messageLength: message.length,
      signatureLength: signature.length,
      messagePreview: message.substring(0, 100) + '...',
    });

    const isValid = await verifyMessage({
      address: walletAddress as `0x${string}`,
      message,
      signature: signature as `0x${string}`,
    });

    logger.debug('Signature verification result', {
      walletAddress,
      isValid,
    });

    return isValid;
  } catch (error) {
    logger.error('Error verifying wallet signature', error, {
      walletAddress,
    });
    return false;
  }
}

/**
 * Extract authentication data from request
 * Supports both headers and body
 * @param request - The incoming request
 * @param body - Optional pre-parsed request body (to avoid consuming the stream twice)
 */
export async function extractAuthFromRequest(
  request: NextRequest,
  body?: any
): Promise<AuthRequest | null> {
  try {
    // PRIORITY 1: Check headers first (most reliable, doesn't consume body stream)
    const walletAddress = request.headers.get('x-wallet-address');
    const signature = request.headers.get('x-signature');
    const message = request.headers.get('x-message');
    const messageEncoded = request.headers.get('x-message-encoded');

    logger.debug('Extracting auth from request', {
      hasWalletAddress: !!walletAddress,
      hasSignature: !!signature,
      hasMessage: !!message,
      messageEncoded,
      hasBody: !!body,
    });

    if (walletAddress && signature && message) {
      // Decode message if it was base64 encoded (to handle newlines in HTTP headers)
      let decodedMessage = message;
      if (messageEncoded === 'true') {
        try {
          decodedMessage = Buffer.from(message, 'base64').toString('utf-8');
          logger.debug('Decoded base64 message', {
            originalLength: message.length,
            decodedLength: decodedMessage.length,
            messagePreview: decodedMessage.substring(0, 50) + '...',
          });
        } catch (error) {
          logger.warn('Failed to decode base64 message', { error });
          // Fall back to using message as-is
        }
      }

      return {
        walletAddress: walletAddress.toLowerCase(),
        signature,
        message: decodedMessage,
        timestamp: undefined,
      };
    }

    // PRIORITY 2: Try to get from pre-parsed body (if provided)
    if (body?.walletAddress && body?.signature && body?.message) {
      return {
        walletAddress: body.walletAddress.toLowerCase(),
        signature: body.signature,
        message: body.message,
        timestamp: body.timestamp,
      };
    }

    // PRIORITY 3: If body not provided, try to parse it (but this consumes the stream)
    // NOTE: Only try to read body if headers are not present, to avoid "Body has already been read" errors
    if (!body) {
      try {
        const parsedBody = await request.json().catch(() => null);
        if (parsedBody?.walletAddress && parsedBody?.signature && parsedBody?.message) {
          return {
            walletAddress: parsedBody.walletAddress.toLowerCase(),
            signature: parsedBody.signature,
            message: parsedBody.message,
            timestamp: parsedBody.timestamp,
          };
        }
      } catch (error) {
        // Body might already be consumed, return null
        logger.debug('Could not parse body for auth data', { error });
      }
    }

    // No auth data found in headers or body
    return null;
  } catch (error) {
    logger.error('Error extracting auth from request', error);
    return null;
  }
}

/**
 * Get user role from database
 */
export async function getUserRole(
  walletAddress: string
): Promise<UserRole | null> {
  try {
    if (!supabaseAdmin) {
      return null;
    }

    const { data, error } = await (supabaseAdmin as any)
      .from('users')
      .select('role')
      .eq('wallet_address', walletAddress.toLowerCase())
      .single();

    if (error || !data) {
      return null;
    }

    return data.role as 'CLIENT' | 'SELLER' | 'ADMIN';
  } catch (error) {
    logger.error('Error getting user role', error, { walletAddress });
    return null;
  }
}

/**
 * Check if user is admin
 */
export async function isAdmin(walletAddress: string): Promise<boolean> {
  const role = await getUserRole(walletAddress);
  return role === 'ADMIN';
}

/**
 * Authenticate request with wallet signature
 * @param request - The incoming request
 * @param requireAuth - Whether authentication is required (default: true)
 * @param body - Optional pre-parsed request body (to avoid consuming the stream twice)
 * @returns AuthResult with success status and user info
 */
export async function authenticateRequest(
  request: NextRequest,
  requireAuth: boolean = true,
  body?: any
): Promise<AuthResult> {
  try {
    // Extract auth data from request
    const authData = await extractAuthFromRequest(request, body);

    if (!authData) {
      if (requireAuth) {
        // Check what's actually in the request to provide better error message
        const hasWalletHeader = !!request.headers.get('x-wallet-address');
        const hasSignatureHeader = !!request.headers.get('x-signature');
        const hasMessageHeader = !!request.headers.get('x-message');
        const hasBodyAuth = !!(body?.walletAddress && body?.signature && body?.message);

        logger.warn('Authentication data missing', {
          hasWalletHeader,
          hasSignatureHeader,
          hasMessageHeader,
          hasBodyAuth,
          bodyKeys: body ? Object.keys(body) : [],
        });

        return {
          success: false,
          error: 'Missing authentication data. Please provide walletAddress, signature, and message. Make sure you have signed the authentication message in your wallet.',
        };
      }
      // If auth is optional, return success without user info
      return { success: true };
    }

    // Verify signature
    const isValid = await verifyWalletSignature(
      authData.walletAddress,
      authData.message,
      authData.signature
    );

    if (!isValid) {
      return {
        success: false,
        error: 'Invalid signature. Authentication failed.',
      };
    }

    // Get user role from database
    const role = await getUserRole(authData.walletAddress);

    return {
      success: true,
      walletAddress: authData.walletAddress,
      role: role || undefined,
    };
  } catch (error) {
    logger.error('Authentication error', error);
    return {
      success: false,
      error: 'Authentication failed. Please try again.',
    };
  }
}

/**
 * Authorize request - check if user has required role
 * @param request - The incoming request
 * @param requiredRole - Required role ('ADMIN', 'SELLER', or 'CLIENT')
 * @param body - Optional pre-parsed request body (to avoid consuming the stream twice)
 * @returns AuthResult with success status
 */
export async function authorizeRequest(
  request: NextRequest,
  requiredRole: UserRole,
  body?: any
): Promise<AuthResult> {
  const authResult = await authenticateRequest(request, true, body);

  if (!authResult.success) {
    return authResult;
  }

  if (!authResult.walletAddress) {
    return {
      success: false,
      error: 'Wallet address not found in authentication data.',
    };
  }

  const userRole = await getUserRole(authResult.walletAddress);

  if (!userRole) {
    return {
      success: false,
      error: 'User not found in database.',
    };
  }

  // Check role hierarchy: ADMIN > SELLER > CLIENT
  const roleHierarchy = {
    CLIENT: 1,
    SELLER: 2,
    ADMIN: 3,
  };

  if (roleHierarchy[userRole] < roleHierarchy[requiredRole]) {
    return {
      success: false,
      error: `Insufficient permissions. Required role: ${requiredRole}, your role: ${userRole}`,
    };
  }

  return {
    success: true,
    walletAddress: authResult.walletAddress,
    role: userRole,
  };
}

/**
 * Middleware wrapper for authenticated routes
 * Returns 401 if authentication fails
 */
export async function withAuth(
  request: NextRequest,
  handler: (walletAddress: string, role?: string) => Promise<Response>,
  requireAuth: boolean = true
): Promise<Response> {
  const authResult = await authenticateRequest(request, requireAuth);

  if (!authResult.success) {
    return handleAuthError(authResult.error || 'Authentication failed');
  }

  if (requireAuth && !authResult.walletAddress) {
    return handleAuthError('Wallet address not found');
  }

  return handler(
    authResult.walletAddress || '',
    authResult.role
  );
}

/**
 * Middleware wrapper for role-based authorization
 * Returns 403 if user doesn't have required role
 * @param request - The incoming request
 * @param requiredRole - Required role ('ADMIN', 'SELLER', or 'CLIENT')
 * @param handler - Handler function to execute if authorization succeeds
 * @param body - Optional pre-parsed request body (to avoid consuming the stream twice)
 */
export async function withRole(
  request: NextRequest,
  requiredRole: UserRole,
  handler: (walletAddress: string, role: string) => Promise<Response>,
  body?: any
): Promise<Response> {
  const authResult = await authorizeRequest(request, requiredRole, body);

  if (!authResult.success) {
    if (authResult.error?.includes('Insufficient permissions')) {
      return NextResponse.json(
        { error: authResult.error },
        { status: 403 }
      );
    }
    return handleAuthError(authResult.error || 'Authorization failed');
  }

  if (!authResult.walletAddress || !authResult.role) {
    return handleAuthError('User information not found');
  }

  return handler(authResult.walletAddress, authResult.role);
}

/**
 * Verify wallet address matches the authenticated user
 * Useful for operations where user can only act on their own data
 */
export function verifyWalletOwnership(
  authenticatedWallet: string,
  targetWallet: string
): boolean {
  return authenticatedWallet.toLowerCase() === targetWallet.toLowerCase();
}

