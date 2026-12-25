import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, roleFromToken } from "@/lib/sessionRole";

// Optimistic page gate (the API still authorises every call): the salon panel needs a signed-in salon user.
// Paths here are relative to basePath.
export async function proxy(req: NextRequest) {
  const role = await roleFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  const to = (pathname: string, next?: string) => {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    url.search = next ? `?next=${encodeURIComponent(next)}` : "";
    return NextResponse.redirect(url);
  };
  if (!role) return to("/login", req.nextUrl.pathname + req.nextUrl.search);
  if (role === "CUSTOMER") return to("/me");
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*", "/onboarding/:path*", "/salon/:path*",
    "/academy/:path*", "/ai/:path*", "/automation/:path*", "/calendar/:path*", "/campaigns/:path*", "/cashier/:path*", "/client-app/:path*",
    "/content/:path*", "/customers/:path*", "/gift-cards/:path*", "/loyalty/:path*", "/marketplace/:path*", "/memberships/:path*", "/modules/:path*",
    "/network/:path*", "/people/:path*", "/notifications/:path*", "/procurement/:path*", "/recommend/:path*", "/referral/:path*", "/referral-store/:path*",
    "/reports/:path*", "/reviews/:path*", "/services/:path*", "/settings/:path*", "/shop/:path*", "/sms/:path*", "/staff/:path*", "/support/:path*", "/wallet/:path*",
  ],
};
