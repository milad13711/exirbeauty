// Marks every paid payment, so first-time income and loyalty income can be told apart.
import { prisma } from "../../db";

const PLAN_KINDS = ["PLAN", "LISTING_PLAN"] as const;

/** FIRST: the salon's first purchase of this kind. RENEWAL: same plan again. SWITCH: another plan. REPEAT: bought again. */
export async function tagPayment(paymentId: string): Promise<string | null> {
  const p = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!p?.tenantId || p.status !== "PAID") return null;
  const plan = (PLAN_KINDS as readonly string[]).includes(p.kind);
  const before = await prisma.payment.findFirst({
    where: { tenantId: p.tenantId, status: "PAID", id: { not: p.id }, kind: plan ? { in: [...PLAN_KINDS] } : p.kind, paidAt: { lte: p.paidAt ?? new Date() } },
    orderBy: { paidAt: "desc" },
    select: { planCode: true },
  });
  const tag = !before ? "FIRST" : !plan ? "REPEAT" : before.planCode === p.planCode ? "RENEWAL" : "SWITCH";
  await prisma.payment.update({ where: { id: p.id }, data: { tag } });
  return tag;
}
