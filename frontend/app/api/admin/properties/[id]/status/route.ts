import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";
import { DYNAMIC_ROUTE_CONFIG } from "@/lib/api-utils";
import { getNoCacheHeaders } from "@/lib/api-utils";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { sanitizeError, createErrorResponse, handleValidationError } from "@/lib/api-errors";
import { validateEnum, validateNumber } from "@/lib/input-validator";
import { withRole, UserRole } from "@/lib/auth-middleware";

export const dynamic = DYNAMIC_ROUTE_CONFIG.dynamic;
export const revalidate = DYNAMIC_ROUTE_CONFIG.revalidate;
export const fetchCache = DYNAMIC_ROUTE_CONFIG.fetchCache;

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Parse body first to avoid "Body has already been read" error
  let body: any = null;
  try {
    body = await request.json();
  } catch (error) {
    return createErrorResponse(
      'Invalid request body',
      400,
      sanitizeError(error),
      'VALIDATION_ERROR'
    );
  }

  return withRole(request, 'ADMIN', async (walletAddress, role) => {
    try {
      // Rate limiting
      const rateLimitResult = await rateLimit(request, { routeType: 'ADMIN' });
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
              ...getNoCacheHeaders(),
            },
          }
        );
      }

      const { status } = body;
      const propertyId = params.id;

      // Validate property ID - database uses UUIDs for id field
      if (!propertyId || typeof propertyId !== 'string') {
        return handleValidationError('Property ID is required', 'propertyId');
      }

      // Validate UUID format (database id field is UUID)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(propertyId)) {
        return handleValidationError(`Invalid propertyId format: ${propertyId}. Expected UUID format.`, 'propertyId');
      }

      const validatedPropertyId = propertyId;

      // Validate status
      const validStatuses = ["DRAFT", "ACTIVE", "SOLD", "DELISTED"];
      const validatedStatus = validateEnum(status, 'status', validStatuses);
      if (validatedStatus instanceof NextResponse) {
        return validatedStatus;
      }

      const supabase = createClient();
      if (!supabase) {
        return createErrorResponse("Database connection failed", 500, undefined, "CONFIG_ERROR");
      }

      const { data, error } = await (supabase as any)
        .from("properties")
        .update({ status: validatedStatus })
        .eq("id", validatedPropertyId)
        .select()
        .single();

      if (error) {
        logger.error("Error updating property status", error);
        const sanitizedError = sanitizeError(error);
        return createErrorResponse(
          "Failed to update property status",
          500,
          sanitizedError,
          "DATABASE_ERROR"
        );
      }

      return NextResponse.json({ property: data }, {
        headers: getNoCacheHeaders(),
      });
    } catch (error: unknown) {
      logger.error("Error in property status API", error);
      const sanitizedError = sanitizeError(error);
      return createErrorResponse(
        "Failed to update property status",
        500,
        sanitizedError,
        "INTERNAL_ERROR"
      );
    }
  });
}
