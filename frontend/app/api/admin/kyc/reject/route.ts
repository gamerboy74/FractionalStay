import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import {
  sanitizeError,
  createErrorResponse,
  handleValidationError,
} from "@/lib/api-errors";
import { validateWalletAddress } from "@/lib/input-validator";
import { withRole, UserRole } from "@/lib/auth-middleware";

// Disable Next.js caching for this route - always execute fresh
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

// Reject KYC
export async function POST(request: NextRequest) {
  // Parse body first to avoid "Body has already been read" error
  let body: any = null;
  try {
    body = await request.json();
  } catch (error) {
    return createErrorResponse(
      "Invalid request body",
      400,
      sanitizeError(error),
      "VALIDATION_ERROR"
    );
  }

  return withRole(request, "ADMIN", async (walletAddress, role) => {
    try {
      // Rate limiting
      const rateLimitResult = await rateLimit(request, { routeType: "ADMIN" });
      if (!rateLimitResult.success) {
        return NextResponse.json(
          {
            error: "Too many requests",
            message: "Rate limit exceeded. Please try again later.",
            retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
          },
          {
            status: 429,
            headers: {
              "X-RateLimit-Limit": rateLimitResult.limit.toString(),
              "X-RateLimit-Remaining": rateLimitResult.remaining.toString(),
              "X-RateLimit-Reset": rateLimitResult.reset.toString(),
              "Retry-After": Math.ceil(
                (rateLimitResult.reset - Date.now()) / 1000
              ).toString(),
            },
          }
        );
      }

      const { address, reason, adminAddress } = body;

      // Validate required fields
      const validatedAddressResult = validateWalletAddress(address, "address");
      if (validatedAddressResult instanceof NextResponse) {
        return validatedAddressResult;
      }
      const validatedAddress = validatedAddressResult;

      const validatedAdminAddressResult = validateWalletAddress(
        adminAddress,
        "adminAddress"
      );
      if (validatedAdminAddressResult instanceof NextResponse) {
        return validatedAdminAddressResult;
      }
      const validatedAdminAddress = validatedAdminAddressResult;

      if (!reason || typeof reason !== "string" || reason.trim().length === 0) {
        return handleValidationError(
          "reason is required and must be a non-empty string",
          "reason"
        );
      }

      // Verify admin address matches authenticated wallet
      if (walletAddress.toLowerCase() !== validatedAdminAddress.toLowerCase()) {
        return createErrorResponse(
          "Admin address mismatch. You can only reject as the authenticated admin.",
          403,
          undefined,
          "UNAUTHORIZED"
        );
      }

      const supabase = createClient();
      if (!supabase) {
        return createErrorResponse(
          "Database not configured",
          500,
          undefined,
          "CONFIG_ERROR"
        );
      }

      // Update KYC document status
      const { error: kycError } = await (supabase as any)
        .from("kyc_documents")
        .update({
          status: "REJECTED",
          rejection_reason: reason,
          reviewed_at: new Date().toISOString(),
          reviewed_by: adminAddress,
        })
        .eq("user_wallet", validatedAddress.toLowerCase());

      if (kycError) {
        logger.error("Error updating KYC", kycError);
        const sanitizedError = sanitizeError(kycError);
        return createErrorResponse(
          "Failed to update KYC document",
          500,
          sanitizedError,
          "DATABASE_ERROR"
        );
      }

      // Update user's kyc_status
      const { error: userError } = await (supabase as any)
        .from("users")
        .update({ kyc_status: "REJECTED" })
        .eq("wallet_address", validatedAddress.toLowerCase());

      if (userError) {
        logger.error("Error updating user KYC status", userError);
      }

      logger.info("KYC rejected", {
        address: validatedAddress,
        reason,
        adminAddress: validatedAdminAddress,
        rejectedAt: new Date().toISOString(),
      });

      return NextResponse.json(
        {
          success: true,
          message: "KYC rejected",
          address: validatedAddress,
          status: "REJECTED",
          reason,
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
      logger.error("KYC rejection error", error);
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Failed to reject KYC",
        500,
        sanitizedError,
        "INTERNAL_ERROR"
      );
    }
  });
}
