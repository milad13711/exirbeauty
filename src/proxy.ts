import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic page gate (the API still authorises every call): the salon panel needs a signed-in salon user,
// and the landing page sends signed-in users straight to their dashboard. Paths here are relative to basePath.
const SESSION_COOKIE = "exir_session";

async function sessionRole(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const role = await sessionRole(req);
  const path = req.nextUrl.pathname;
  const to = (pathname: string, next?: string) => {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    url.search = next ? `?next=${encodeURIComponent(next)}` : "";
    return NextResponse.redirect(url);
  };

  if (path === "/") return role && role !== "CUSTOMER" ? to(role === "ADMIN" || role === "SUPER_ADMIN" ? "/admin" : "/dashboard") : NextResponse.next();
  if (!role) return to("/login", path + req.nextUrl.search);
  if (role === "CUSTOMER") return to("/me");
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*", "/onboarding/:path*",
    "/academy/:path*", "/ai/:path*", "/automation/:path*", "/calendar/:path*", "/campaigns/:path*", "/cashier/:path*", "/client-app/:path*",
    "/content/:path*", "/customers/:path*", "/gift-cards/:path*", "/loyalty/:path*", "/marketplace/:path*", "/memberships/:path*", "/modules/:path*",
    "/network/:path*", "/notifications/:path*", "/procurement/:path*", "/recommend/:path*", "/referral/:path*", "/referral-store/:path*",
    "/reports/:path*", "/reviews/:path*", "/services/:path*", "/settings/:path*", "/shop/:path*", "/sms/:path*", "/staff/:path*", "/support/:path*", "/wallet/:path*",
  ],
};
