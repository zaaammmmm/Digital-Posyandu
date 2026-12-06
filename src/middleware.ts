import { NextRequest, NextResponse } from "next/server";
import { SESSION_EXPIRED_PATH } from "@/lib/auth/role-routes";

/**
 * Lapisan pertama: tanpa cookie sesi, halaman dashboard langsung dialihkan (307)
 * sebelum dirender. Middleware tidak memverifikasi token (runtime edge tanpa
 * Admin SDK); verifikasi cookie sesi dan membership dilakukan oleh layout server
 * lewat requirePageContext().
 */
export function middleware(req: NextRequest) {
  if (!req.cookies.get("__session")?.value) {
    return NextResponse.redirect(new URL(SESSION_EXPIRED_PATH, req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/ortu/:path*", "/kader/:path*", "/admin/:path*", "/reviewer/:path*"] };
