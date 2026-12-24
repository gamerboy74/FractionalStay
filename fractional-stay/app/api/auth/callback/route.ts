import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/utils";

/**
 * PKCE Auth Callback — exchanges code for session, then routes by role.
 * Handles both email confirmation links and Google OAuth redirects.
 * URL: /api/auth/callback?code=xxx&next=/hotel/dashboard
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && user) {
      // 1. If explicit safe destination was requested, honour it
      const safeNext = sanitizeRedirectPath(next, "");
      if (safeNext && safeNext !== "/" && !safeNext.startsWith("/login") && !safeNext.startsWith("/register")) {
        return NextResponse.redirect(new URL(safeNext, origin));
      }

      // 2. Persona-based smart redirection from fs_role JWT claim
      const role = user.app_metadata?.fs_role || "CUSTOMER";

      if (role === "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/admin", origin));
      }

      if (role === "HOTEL_OWNER") {
        const { data: org } = await supabase
          .from("organizations")
          .select("id, hotels(id)")
          .eq("owner_id", user.id)
          .maybeSingle();

        const hasHotel = org?.hotels && (org.hotels as any[]).length > 0;
        return NextResponse.redirect(new URL(hasHotel ? "/hotel/dashboard" : "/hotel/onboarding", origin));
      }

      if (role === "HOTEL_STAFF") {
        return NextResponse.redirect(new URL("/hotel/bookings", origin));
      }

      // Default: Customer
      return NextResponse.redirect(new URL("/account/bookings", origin));
    }
  }

  // Auth failure — send back to login with error flag
  return NextResponse.redirect(new URL("/login?error=auth_callback_failed", origin));
}
