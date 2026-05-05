import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_PUBLIC_PATH } from "@/lib/admin-path";

const ADMIN_COOKIE = "aurora_admin_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(ADMIN_COOKIE)?.value);

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }

    if (!hasSession) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
  }

  if (pathname.startsWith(ADMIN_PUBLIC_PATH)) {
    const internalAdminPath = pathname.replace(ADMIN_PUBLIC_PATH, "/admin") || "/admin";

    if (internalAdminPath === "/admin/login") {
      return NextResponse.rewrite(new URL(internalAdminPath, request.url));
    }

    if (!hasSession) {
      const loginUrl = new URL(`${ADMIN_PUBLIC_PATH}/login`, request.url);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.rewrite(new URL(internalAdminPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/:path*"
};
