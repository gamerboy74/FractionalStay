import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { sanitizeError, createErrorResponse } from "@/lib/api-errors";
import { withRole, UserRole } from "@/lib/auth-middleware";
import { validatePagination } from "@/lib/input-validator";

// Disable Next.js caching for this route - always fetch fresh data
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export async function GET(request: NextRequest) {
  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting - use wallet address for authenticated users (higher limits)
      const rateLimitResult = await rateLimit(request, { 
        routeType: 'ADMIN',
        walletAddress: walletAddress // Pass wallet address for higher limits
      });
      if (!rateLimitResult.success) {
        return NextResponse.json(
          {
            error: 'Too many requests',
            message: 'Rate limit exceeded. Please try again later.',
            retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
          },
          {
            status: 429,
            headers: {
              'X-RateLimit-Limit': rateLimitResult.limit.toString(),
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil(
                (rateLimitResult.reset - Date.now()) / 1000
              ).toString(),
            },
          }
        );
      }

      if (!supabaseAdmin) {
        logger.error("Supabase admin client not configured", {
          hasUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
          hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
          hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        });
        return createErrorResponse(
          "Database not configured. Check SUPABASE_SERVICE_ROLE_KEY environment variable.",
          500,
          undefined,
          "CONFIG_ERROR"
        );
      }

      // Parse pagination parameters
      const { searchParams } = new URL(request.url)
      let limit: number
      let offset: number
      try {
        const pagination = validatePagination(
          searchParams.get('limit'),
          searchParams.get('offset'),
          50,
          200
        )
        limit = pagination.limit
        offset = pagination.offset
      } catch (error) {
        return createErrorResponse(
          'Invalid pagination parameters',
          400,
          sanitizeError(error),
          'VALIDATION_ERROR'
        )
      }

      // Parse optional status filter
      const statusFilter = searchParams.get('status')
      const validStatuses = ['PENDING', 'APPROVED', 'REJECTED']
      const status = statusFilter && validStatuses.includes(statusFilter.toUpperCase())
        ? statusFilter.toUpperCase()
        : undefined

    // Fetch KYC documents with pagination
    // Select only needed fields from kyc_documents for better performance
    // Note: document_cid doesn't exist - use document_hash instead
    let query = (supabaseAdmin as any)
      .from("kyc_documents")
      .select(
        "id, user_wallet, wallet_address, full_name, status, document_hash, submitted_at, reviewed_at, reviewed_by, rejection_reason, sbt_token_id, sbt_mint_tx_hash",
        { count: 'exact' }
      )
      .order("submitted_at", { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply status filter if provided
    if (status) {
      query = query.eq('status', status)
    }

    const { data: kycDocs, error: kycError, count } = await query

    if (kycError) {
      logger.error("Error fetching KYC documents", kycError, {
        errorCode: kycError.code,
        errorMessage: kycError.message,
      });
      const sanitizedError = sanitizeError(kycError);
      return createErrorResponse(
        "Failed to fetch KYC documents",
        500,
        sanitizedError,
        "DATABASE_ERROR"
      );
    }

    // Fetch users separately to get proper names
    const walletAddresses = new Set<string>();
    (kycDocs || []).forEach((doc: any) => {
      if (doc.wallet_address)
        walletAddresses.add(doc.wallet_address.toLowerCase());
      if (doc.user_wallet) walletAddresses.add(doc.user_wallet.toLowerCase());
    });

    // Only fetch users if we have wallet addresses
    let usersData: any[] = [];
    if (walletAddresses.size > 0) {
      const { data } = await (supabaseAdmin as any)
        .from("users")
        .select("wallet_address, name, email")
        .in("wallet_address", Array.from(walletAddresses));
      usersData = data || [];
    }

    // Create a map of wallet address to user data
    const userMap = new Map<string, any>();
    (usersData || []).forEach((user: any) => {
      userMap.set(user.wallet_address?.toLowerCase(), user);
    });

    // Normalize wallet address fields and ensure proper name from users table
    const normalizedData = (kycDocs || []).map((doc: any) => {
      const walletAddr = (
        doc.wallet_address ||
        doc.user_wallet ||
        ""
      ).toLowerCase();
      const user = userMap.get(walletAddr);

      // Clean up full_name - remove null, undefined, empty strings, or invalid values
      let kycFullName = doc.full_name;

      // Validate full_name - it should be a proper string
      if (
        !kycFullName ||
        typeof kycFullName !== "string" ||
        kycFullName.trim() === "" ||
        kycFullName.length < 2 ||
        kycFullName.toLowerCase() === "null" ||
        kycFullName.toLowerCase() === "undefined" ||
        kycFullName.toLowerCase() === "unknown"
      ) {
        kycFullName = null;
      }

      // Priority: user.name (from users table) > cleaned kyc_full_name > wallet address
      // Always prefer users.name as it's the source of truth
      const finalName =
        user?.name && user.name.trim().length > 0
          ? user.name.trim()
          : kycFullName && kycFullName.trim().length > 0
          ? kycFullName.trim()
          : walletAddr && walletAddr.length > 0
          ? `${walletAddr.slice(0, 6)}...${walletAddr.slice(-4)}`
          : "Unknown User";

      // Return cleaned document with proper name
      // Keep original full_name from kyc_documents table for details view
      // Use normalized name for list display
      const cleanedDoc = {
        ...doc, // Original kyc_documents data preserved
        wallet_address: doc.wallet_address || doc.user_wallet || walletAddr,
        user_wallet: doc.user_wallet || doc.wallet_address || walletAddr,
        display_name: finalName, // Normalized name for list display (uses users.name if available)
        full_name: doc.full_name, // Original full_name from kyc_documents table (for details)
        user_name: user?.name || null,
        user_email: user?.email || null,
      };

      // Remove any undefined/null debug fields
      Object.keys(cleanedDoc).forEach((key) => {
        if (cleanedDoc[key] === undefined) {
          delete cleanedDoc[key];
        }
      });

      return cleanedDoc;
    });

    logger.info("KYC documents fetched successfully", {
      count: normalizedData?.length || 0,
      pending:
        normalizedData?.filter((d: any) => d.status === "PENDING").length || 0,
      sample: normalizedData.slice(0, 3).map((d: any) => ({
        wallet: d.wallet_address,
        name: d.full_name,
        user_name: d.user_name,
      })),
    });

    // Return with no-cache headers to prevent caching
    return NextResponse.json(
      {
        success: true,
        documents: normalizedData || [],
        total: count || 0,
        limit,
        offset,
        hasMore: (count || 0) > offset + limit,
        ...(status && { status }),
      },
      {
        headers: {
          "Cache-Control":
            "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
          Pragma: "no-cache",
          Expires: "0",
          "Surrogate-Control": "no-store",
          "X-Accel-Expires": "0",
          "X-Cache-Control": "no-store",
        },
      }
    );
    } catch (error: unknown) {
      logger.error("KYC list error", error);
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Internal server error",
        500,
        sanitizedError,
        "INTERNAL_ERROR"
      );
    }
  });
}
