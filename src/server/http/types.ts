import type { Role } from "@prisma/client";

export type Session = { userId: string; role: Role; tenantId: string | null; name: string };
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** public: no login · user: any signed-in user · { roles }: signed-in with one of these roles */
export type AuthRule = "public" | "user" | { roles: readonly Role[] };

export type Ctx = {
  req: Request;
  params: Record<string, string>;
  query: URLSearchParams;
  session: Session | null;
  /** Tenant this request acts on (own tenant, or `x-tenant-id` for admins). Null on platform routes. */
  tenantId: string | null;
  ip: string;
  /** Extra response headers (e.g. Set-Cookie) */
  headers: Headers;
  /** Parsed JSON body (size-capped); empty object when there is none */
  body: () => Promise<unknown>;
};

export type Route = {
  method: Method;
  /** e.g. "/finder/listings/:id" (mounted under /api/v1) */
  path: string;
  auth?: AuthRule; // default "public"
  /** Module that must be active for the acting tenant. Tenant-scoped modules get theirs automatically; `false` opts a public route out (it must then resolve the tenant and check entitlement itself). */
  module?: string | false;
  /** Still reachable by a suspended salon (so it can see why and contact support). */
  whileSuspended?: boolean;
  /** Also reachable while the salon's paid period is over (paying again, choosing the free plan). */
  whileExpired?: boolean;
  /** Larger than the default body cap, for routes that take a file. */
  maxBody?: number;
  handler: (c: Ctx) => Promise<unknown>;
};
