// Subscription rules, shared by entitlements, plan limits, the request guard and the salon profile.

export type SubLike = { status: string; expiresAt: Date | null } | null | undefined;

/**
 * A paid (or trial) period that has run out. The salon is not moved to another plan: it pays again or chooses
 * the free plan itself. A canceled subscription is not "lapsed": it stays blocked.
 */
export function isLapsed(sub: SubLike, now = Date.now()): boolean {
  if (!sub) return false;
  if (sub.status === "EXPIRED") return true;
  return (sub.status === "ACTIVE" || sub.status === "TRIAL") && !!sub.expiresAt && sub.expiresAt.getTime() <= now;
}
