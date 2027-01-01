import { DEFAULT_SHADES, TRYON_KINDS, type Shade, type TryOnKind } from "@/lib/tryonShades";
import { prisma } from "../../db";
import { badRequest, notFound } from "../../http/errors";
import { assertModuleActive } from "../../platform/modules/service";

const MAX_PER_KIND = 30;
const select = { id: true, kind: true, title: true, color: true } as const;

export const ownShades = async (tenantId: string) => (await prisma.tryOnShade.findMany({ where: { tenantId }, orderBy: { createdAt: "asc" }, select })) as Shade[];

export async function addShade(tenantId: string, b: { kind: TryOnKind; title: string; color: string }) {
  if ((await prisma.tryOnShade.count({ where: { tenantId, kind: b.kind } })) >= MAX_PER_KIND) throw badRequest("برای هر بخش حداکثر ۳۰ رنگ می‌شود ثبت کرد");
  return prisma.tryOnShade.create({ data: { tenantId, ...b }, select });
}

export async function removeShade(tenantId: string, id: string) {
  const r = await prisma.tryOnShade.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw notFound("رنگ پیدا نشد");
}

/** What a customer sees: the salon's own colours, and the starter set for a part it has not filled in. */
export async function publicTryOn(slug: string) {
  const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true, name: true, status: true } });
  if (!tenant || tenant.status !== "ACTIVE") throw notFound("سالن پیدا نشد");
  await assertModuleActive(tenant.id, "tryon");
  const own = await ownShades(tenant.id);
  const shades = TRYON_KINDS.flatMap((k) => { const mine = own.filter((s) => s.kind === k); return mine.length ? mine : DEFAULT_SHADES[k]; });
  return { salon: tenant.name, shades };
}
