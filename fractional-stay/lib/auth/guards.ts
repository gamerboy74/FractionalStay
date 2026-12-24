import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { UserRole } from "@/types";
import { AppError, UnauthorizedError, ForbiddenError } from "@/lib/errors";

export interface AuthenticatedContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: {
    id: string;
    email?: string;
    role: UserRole;
    app_metadata: Record<string, any>;
    user_metadata: Record<string, any>;
  };
  role: UserRole;
}

/**
 * Ensures the request is made by an authenticated user.
 * Throws UnauthorizedError (401) if no active session exists.
 */
export async function requireUser(): Promise<AuthenticatedContext> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    throw new UnauthorizedError("Authentication required to access this endpoint.");
  }

  const role = (user.app_metadata?.fs_role as UserRole) || "CUSTOMER";

  return {
    supabase,
    user: {
      ...user,
      role,
      app_metadata: user.app_metadata ?? {},
      user_metadata: user.user_metadata ?? {},
    },
    role,
  };
}

/**
 * Ensures the authenticated user has one of the allowed roles.
 * Throws ForbiddenError (403) if role doesn't match.
 */
export async function requireRole(allowedRoles: UserRole[]): Promise<AuthenticatedContext> {
  const ctx = await requireUser();

  if (!allowedRoles.includes(ctx.role)) {
    throw new ForbiddenError(
      `Access denied. Role '${ctx.role}' does not have sufficient permissions for this operation.`
    );
  }

  return ctx;
}

/**
 * Guard strictly for Super Admin operations (Platform commission, KYC approval, global overrides)
 */
export async function requireAdmin(): Promise<AuthenticatedContext> {
  return requireRole(["SUPER_ADMIN"]);
}

/**
 * Guard for Hotel Operations (turnstile scanning, room statuses, hourly occupancy)
 */
export async function requireHotelStaff(): Promise<AuthenticatedContext> {
  return requireRole(["HOTEL_OWNER", "HOTEL_STAFF", "SUPER_ADMIN"]);
}

/**
 * Guard strictly for Hotel Owners (payout requests, bank modifications, staff invitations)
 */
export async function requireHotelOwner(): Promise<AuthenticatedContext> {
  return requireRole(["HOTEL_OWNER", "SUPER_ADMIN"]);
}

/**
 * Guard for client-facing account actions (bookings, reviews, saved lists)
 */
export async function requireClient(): Promise<AuthenticatedContext> {
  return requireRole(["CUSTOMER", "SUPER_ADMIN", "HOTEL_OWNER", "HOTEL_STAFF"]);
}

/**
 * Prevents IDOR (Insecure Direct Object Reference).
 * Verifies that the user owns or is authorized staff for the specific hotelId.
 */
export async function verifyHotelAccess(hotelId: string, ctx: AuthenticatedContext): Promise<boolean> {
  if (!hotelId) {
    throw new ForbiddenError("Property identifier is required.");
  }
  if (ctx.role === "SUPER_ADMIN") return true;

  const admin = createServiceClient();

  const { data: hotel } = await admin
    .from("hotels")
    .select("id, org_id")
    .eq("id", hotelId)
    .maybeSingle();

  if (!hotel) {
    throw new ForbiddenError("Property not found or unauthorized access.");
  }

  // Check organization ownership
  const { data: org } = await admin
    .from("organizations")
    .select("owner_id")
    .eq("id", hotel.org_id)
    .maybeSingle();

  if (org && org.owner_id === ctx.user.id) {
    return true;
  }

  // Check active staff membership for HOTEL_STAFF
  if (ctx.role === "HOTEL_STAFF") {
    const { data: membership } = await admin
      .from("hotel_staff")
      .select("id")
      .eq("hotel_id", hotelId)
      .eq("user_id", ctx.user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (membership) {
      return true;
    }
  }

  throw new ForbiddenError("You are not authorized to manage this specific hotel property.");
}

/**
 * Helper to handle auth errors uniformly across API Route Handlers
 */
export function handleAuthError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        code: error.code,
      },
      { status: error.statusCode }
    );
  }

  console.error("[Auth Guard Error]:", error);
  return NextResponse.json(
    {
      success: false,
      error: "An unexpected authorization error occurred.",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 }
  );
}
