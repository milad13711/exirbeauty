// What a salon whose paid period is over sees, and the one thing it may do besides paying: move to the free plan.
import { prisma } from "../db";
import { conflict, notFound } from "../http/errors";
import { MODULES } from "../modules";
import { changePlan } from "./modules/service";
import { isLapsed } from "./modules/subscription";

async function load(tenantId: string) {
  const [t, free] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, include: { subscription: { include: { plan: { include: { modules: true } } } }, modules: true } }),
    prisma.plan.findUnique({ where: { code: "free" }, include: { modules: true } }),
  ]);
  if (!t?.subscription || !free) throw notFound("اشتراک پیدا نشد");
  return { t, sub: t.subscription, free };
}

/** What choosing the free plan would take away. */
export async function lapseSummary(tenantId: string) {
  const { t, sub, free } = await load(tenantId);
  const keep = new Set(free.modules.map((m) => m.moduleId));
  const had = [...sub.plan.modules.map((m) => m.moduleId), ...t.modules.filter((m) => m.addon).map((m) => m.moduleId)];
  const names = await prisma.module.findMany({ where: { id: { in: had.filter((id) => !keep.has(id)) } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const [logins, customers, appointments] = await Promise.all([
    prisma.user.count({ where: { tenantId, role: "STAFF", active: true } }),
    prisma.customer.count({ where: { tenantId } }),
    prisma.appointment.count({ where: { tenantId } }),
  ]);
  const limits = (sub.plan.limits ?? {}) as { directBooking?: boolean };
  return {
    planCode: sub.plan.code, planTitle: sub.plan.title, expiredAt: sub.expiresAt,
    losesModules: names.map((m) => MODULES.find((x) => x.id === m.id)?.name ?? m.name),
    losesOnlineBooking: limits.directBooking !== false && !(free.limits as { directBooking?: boolean }).directBooking,
    staffLogins: logins, customers, appointments,
  };
}

export async function chooseFree(tenantId: string) {
  const { sub } = await load(tenantId);
  if (!isLapsed(sub)) throw conflict("اشتراک شما هنوز فعال است", "NOT_EXPIRED");
  await changePlan(tenantId, "free");
  // The free plan is a single user; the others are switched off, not deleted, and come back after an upgrade.
  await prisma.user.updateMany({ where: { tenantId, role: "STAFF", active: true }, data: { active: false } });
}
