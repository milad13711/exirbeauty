import { jwtVerify } from "jose";

export const SESSION_COOKIE = "exir_session";

/** The role in a session token (verified), or null. Used for page-level decisions only; the API authorises every call itself. */
export async function roleFromToken(token: string | undefined): Promise<string | null> {
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

/** Where a signed-in user's own panel lives. */
export const panelFor = (role: string) => (role === "ADMIN" || role === "SUPER_ADMIN" ? "/admin" : role === "CUSTOMER" ? "/me" : "/dashboard");
