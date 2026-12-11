import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { authClient } from "@/lib/auth-client";

const authRoutes = ["/login", "/register"];
const protectedRoutes = [
  "/home",
  "/workspace",
  "/ticket",
  "/settings",
  "/org-settings",
];

function isRouteMatch(pathname: string, routes: string[]): boolean {
  return routes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

async function hasValidSession(request: NextRequest): Promise<boolean> {
  if (!getSessionCookie(request)) {
    return false;
  }

  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return false;
  }

  try {
    const { data } = await authClient.getSession({
      fetchOptions: {
        headers: { cookie },
      },
    });
    return Boolean(data?.session);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthRoute = isRouteMatch(pathname, authRoutes);
  const isProtectedRoute = isRouteMatch(pathname, protectedRoutes);

  if (!isAuthRoute && !isProtectedRoute) {
    return NextResponse.next();
  }

  const isAuthenticated = await hasValidSession(request);

  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  if (isProtectedRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/register",
    "/home",
    "/home/:path*",
    "/workspace",
    "/workspace/:path*",
    "/ticket",
    "/ticket/:path*",
    "/settings",
    "/settings/:path*",
    "/org-settings",
    "/org-settings/:path*",
  ],
};
