import NextAuth from "next-auth";
import authConfig from "@/auth.config";

// Next.js 16 renamed middleware.ts to proxy.ts. Uses the edge-safe config
// (no Prisma import); the authorized callback redirects to /login.
// Next.js detects the proxy export statically, so it can't be destructured.
const { auth } = NextAuth(authConfig);
export default auth;

export const config = {
  // API routes handle their own auth (401); only pages redirect.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login|.*\\..*).*)"],
};
