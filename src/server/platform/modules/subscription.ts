// Subscription rules, shared by entitlements, plan limits and the salon profile.
import { prisma } from "../../db";

export type SubLike = { status: string; expiresAt: Date | null } | null | undefined;

/** A paid (or trial) period that has run out. A canceled subscription is not "lapsed": it stays blocked. */
export function isLapsed(sub: SubLike, now = Date.now()): boolean {
  if (!sub) return false;
  if (sub.status === "EXPIRED") return true;
  return (sub.status === "ACTIVE" || sub.status === "TRIAL") && !!sub.expiresAt && sub.expiresAt.getTime() <= now;
}

/**
 * The subscription that applies right now: when a paid period runs out the salon keeps working on the free plan
 * (the stored row is left as it is, so renewing brings everything back).
 */
export async function effectiveSubscription<S extends { status: string; expiresAt: Date | null; plan: object }>(sub: S | null) {
  if (!sub || !isLapsed(sub)) return sub;
  const free = await prisma.plan.findUnique({ where: { code: "free" }, include: { modules: true } });
  return free ? { ...sub, status: "ACTIVE" as const, expiresAt: null, plan: free } : sub;
}
