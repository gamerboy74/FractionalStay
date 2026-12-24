import { updateSession } from "@/lib/supabase/middleware";
import { sanitizeRedirectPath } from "@/lib/utils";
import { type NextRequest, NextResponse } from "next/server";

const HOTEL_ROLES = new Set(["HOTEL_OWNER", "HOTEL_STAFF", "SUPER_ADMIN"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { supabaseResponse, user } = await updateSession(request);
  const role = user?.app_metadata?.fs_role as string | undefined;

  // ── Admin pages: SUPER_ADMIN + authenticated session ──
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!user) {
      const from = sanitizeRedirectPath(`${pathname}${search}`, "/admin");
      return NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    }
    if (role !== "SUPER_ADMIN") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // ── Admin API routes: 401/403 JSON response ──
  if (pathname.startsWith("/api/admin")) {
    if (!user) {
      return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
    }
    if (role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Superadmin role required", code: "FORBIDDEN" }, { status: 403 });
    }
  }

  // ── Hotel partner pages: HOTEL_OWNER, HOTEL_STAFF, or SUPER_ADMIN (exclude public /hotels) ──
  if (pathname === "/hotel" || pathname.startsWith("/hotel/")) {
    if (!user) {
      const from = sanitizeRedirectPath(`${pathname}${search}`, "/hotel/dashboard");
      return NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    }
    if (!role || !HOTEL_ROLES.has(role)) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // ── Hotel partner API routes: 401/403 JSON response (except invite acceptance) ──
  if (pathname.startsWith("/api/hotel") && pathname !== "/api/hotel/staff/accept-invite") {
    if (!user) {
      return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
    }
    if (!role || !HOTEL_ROLES.has(role)) {
      return NextResponse.json({ error: "Hotel staff role required", code: "FORBIDDEN" }, { status: 403 });
    }
  }

  // ── Client Account pages: authenticated user ──
  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (!user) {
      const from = sanitizeRedirectPath(`${pathname}${search}`, "/account");
      return NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    }
  }

  // ── Client API routes: authenticated user ──
  if (pathname.startsWith("/api/client")) {
    if (!user) {
      return NextResponse.json({ error: "Authentication required", code: "UNAUTHORIZED" }, { status: 401 });
    }
  }

  // ── Auth routes: redirect if already logged in ──
  if ((pathname === "/login" || pathname === "/register") && user) {
    if (role === "SUPER_ADMIN") return NextResponse.redirect(new URL("/admin", request.url));
    if (role === "HOTEL_OWNER" || role === "HOTEL_STAFF") {
      return NextResponse.redirect(new URL("/hotel/dashboard", request.url));
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
