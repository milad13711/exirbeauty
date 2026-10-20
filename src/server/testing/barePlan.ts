import { prisma } from "../db";

/**
 * Integration tests only: an inactive (never listed or sold) plan with no modules and no capability flags,
 * for "salon without this module" cases now that the free plan includes the core modules.
 */
export async function barePlanId(): Promise<string> {
  const p = await prisma.plan.upsert({
    where: { code: "test-bare" },
    create: { code: "test-bare", title: "test-bare", priceMonthly: 0, sortOrder: 99, active: false, limits: { staff: 1, dashboard: false, leads: false, directBooking: false } },
    update: {},
  });
  return p.id;
}
