import { Prisma } from "@prisma/client";
import { assertModuleActive } from "../../platform/modules/service";
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { nameClose, normalizePhone, phoneClose } from "@/lib/similar";
import type { CustomerBody } from "./schemas";

// Every query below is scoped by tenantId taken from the session (never from the request body/URL),
// so one salon can never read or change another salon's customers.

const date = (s: string | null | undefined) => (s ? new Date(`${s}T00:00:00.000Z`) : s === null ? null : undefined);

const summarySelect = { id: true, name: true, phone: true, gender: true, tags: true, source: true, createdAt: true, birthDate: true } satisfies Prisma.CustomerSelect;

export async function list(tenantId: string, f: { q?: string; tag?: string; cursor?: string; limit: number }) {
  const where: Prisma.CustomerWhereInput = { tenantId, archivedAt: null };
  if (f.tag) where.tags = { has: f.tag };
  if (f.q) {
    const q = f.q.replace(/[\s-]/g, "");
    where.OR = [{ name: { contains: f.q, mode: "insensitive" } }, ...(/^\d+$/.test(q) ? [{ phone: { contains: q } }] : [])];
  }
  const rows = await prisma.customer.findMany({
    where, select: summarySelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: f.limit + 1,
    ...(f.cursor ? { cursor: { id: f.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > f.limit;
  const items = hasMore ? rows.slice(0, f.limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null, ...(f.cursor ? {} : { total: await prisma.customer.count({ where }) }) };
}

/**
 * Looks for an existing record before a new one is typed in: `same` is the owner of exactly this phone (a phone is
 * one customer, archived ones included), `similar` are likely the same person with a typo in the name or number.
 */
export async function match(tenantId: string, f: { name: string; phone: string }) {
  const phone = normalizePhone(f.phone);
  const found = /^09\d{9}$/.test(phone) ? await prisma.customer.findUnique({ where: { tenantId_phone: { tenantId, phone } }, select: summarySelect }) : null;
  if (found) return { same: found, similar: [] };
  if (!f.name && phone.length !== 11) return { same: null, similar: [] };
  // ponytail: scans the salon's whole list in memory; move to pg_trgm if a salon outgrows a few thousand customers.
  const all = await prisma.customer.findMany({ where: { tenantId, archivedAt: null }, select: summarySelect, take: 5000, orderBy: { createdAt: "desc" } });
  return { same: null, similar: all.filter((c) => phoneClose(c.phone, phone) || nameClose(c.name, f.name)).slice(0, 5) };
}

/** Brings an archived customer back exactly as they were. */
export async function restore(tenantId: string, id: string) {
  const r = await prisma.customer.updateMany({ where: { id, tenantId }, data: { archivedAt: null } });
  if (r.count === 0) throw notFound("مشتری پیدا نشد");
  return prisma.customer.findUniqueOrThrow({ where: { id }, select: summarySelect });
}

async function own(tenantId: string, id: string) {
  const c = await prisma.customer.findFirst({ where: { id, tenantId, archivedAt: null } });
  if (!c) throw notFound("مشتری پیدا نشد");
  return c;
}

export async function get(tenantId: string, id: string) {
  const c = await own(tenantId, id);
  const visits = await prisma.customerVisit.findMany({ where: { tenantId, customerId: id }, orderBy: { at: "desc" }, take: 50 });
  const stats = await prisma.customerVisit.aggregate({ where: { tenantId, customerId: id }, _count: true, _sum: { price: true }, _max: { at: true } });
  return { ...c, visits, stats: { visitCount: stats._count, lastVisitAt: stats._max.at, ...(await money(tenantId, id, stats._sum.price ?? 0)) } };
}

/**
 * A finished service is not a paid one. With a till, "paid" is what invoices actually collected; what is still owed
 * and what was done without any invoice are shown apart. Without a till there is only the value of the services.
 */
async function money(tenantId: string, customerId: string, serviceValue: number) {
  const billing = await assertModuleActive(tenantId, "cashier").then(() => true, () => false);
  if (!billing) return { billing, totalSpent: serviceValue, debt: 0, unbilled: 0 };
  const where = { tenantId, status: { not: "VOID" as const } };
  const sales = await prisma.sale.aggregate({ where: { ...where, customerId }, _sum: { total: true, debt: true } });
  const done = await prisma.appointment.findMany({ where: { tenantId, customerId, status: "DONE" }, select: { id: true, price: true } });
  const billed = new Set((await prisma.sale.findMany({ where: { ...where, apptId: { in: done.map((a) => a.id) } }, select: { apptId: true } })).map((s) => s.apptId));
  const debt = sales._sum.debt ?? 0;
  return { billing, totalSpent: (sales._sum.total ?? 0) - debt, debt, unbilled: done.reduce((n, a) => n + (billed.has(a.id) ? 0 : a.price), 0) };
}

async function assertReferrer(tenantId: string, referredById: string | null | undefined, selfId?: string) {
  if (!referredById) return;
  if (referredById === selfId) throw badRequest("مشتری نمی‌تواند معرف خودش باشد");
  if (!(await prisma.customer.count({ where: { id: referredById, tenantId } }))) throw badRequest("معرف پیدا نشد");
}

function phoneTaken(e: unknown): never | void {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("این شماره قبلاً برای مشتری دیگری ثبت شده", "PHONE_TAKEN");
  throw e;
}

export async function create(tenantId: string, b: CustomerBody) {
  await assertReferrer(tenantId, b.referredById);
  // An archived customer with this phone is restored instead of colliding with the unique index.
  const archived = await prisma.customer.findFirst({ where: { tenantId, phone: b.phone, archivedAt: { not: null } } });
  const data = { name: b.name, gender: b.gender, birthDate: date(b.birthDate), note: b.note, tags: b.tags, allergies: b.allergies, occasions: b.occasions, beauty: b.beauty as Prisma.InputJsonValue, source: b.source, referredById: b.referredById ?? null };
  try {
    return archived
      ? await prisma.customer.update({ where: { id: archived.id }, data: { ...data, archivedAt: null }, select: summarySelect })
      : await prisma.customer.create({ data: { tenantId, phone: b.phone, ...data }, select: summarySelect });
  } catch (e) { return phoneTaken(e); }
}

export async function update(tenantId: string, id: string, p: Partial<CustomerBody>) {
  await own(tenantId, id);
  if (p.referredById !== undefined) await assertReferrer(tenantId, p.referredById, id);
  const { birthDate, beauty, referredById, ...rest } = p;
  try {
    return await prisma.customer.update({
      where: { id },
      data: { ...rest, ...(birthDate !== undefined ? { birthDate: date(birthDate) } : {}), ...(beauty ? { beauty: beauty as Prisma.InputJsonValue } : {}), ...(referredById !== undefined ? { referredById } : {}) },
      select: summarySelect,
    });
  } catch (e) { return phoneTaken(e); }
}

export async function archive(tenantId: string, id: string) {
  await own(tenantId, id);
  await prisma.customer.update({ where: { id }, data: { archivedAt: new Date() } });
}

export async function addVisit(tenantId: string, customerId: string, v: { at: string; service: string; category: string; staffName: string; price: number; note: string }) {
  await own(tenantId, customerId);
  return prisma.customerVisit.create({ data: { tenantId, customerId, ...v, at: new Date(v.at) } });
}

export async function deleteVisit(tenantId: string, customerId: string, visitId: string) {
  const r = await prisma.customerVisit.deleteMany({ where: { id: visitId, customerId, tenantId } });
  if (r.count === 0) throw notFound("سابقه پیدا نشد");
}

/** Bulk import (e.g. from Excel). Existing phones are skipped, never overwritten; a report says what happened per row. */
export async function importRows(tenantId: string, rows: { name: string; phone: string; gender?: CustomerBody["gender"]; note?: string; tags?: string[]; allergies?: string[]; birthDate?: string | null }[]) {
  const seen = new Set<string>();
  const existing = new Set((await prisma.customer.findMany({ where: { tenantId, phone: { in: rows.map((r) => r.phone) } }, select: { phone: true } })).map((c) => c.phone));
  const fresh: typeof rows = [];
  const skipped: { row: number; phone: string; reason: "EXISTS" | "DUPLICATE_IN_FILE" }[] = [];
  rows.forEach((r, i) => {
    if (existing.has(r.phone)) skipped.push({ row: i + 1, phone: r.phone, reason: "EXISTS" });
    else if (seen.has(r.phone)) skipped.push({ row: i + 1, phone: r.phone, reason: "DUPLICATE_IN_FILE" });
    else { seen.add(r.phone); fresh.push(r); }
  });
  if (fresh.length) {
    await prisma.customer.createMany({
      data: fresh.map((r) => ({ tenantId, name: r.name, phone: r.phone, gender: r.gender ?? "FEMALE", note: r.note ?? "", tags: r.tags ?? ["وارد شده"], allergies: r.allergies ?? [], birthDate: date(r.birthDate) ?? null, source: "import" })),
      skipDuplicates: true,
    });
  }
  return { created: fresh.length, skipped };
}

/** For other modules (calendar online booking): the customer with this phone, restoring an archived one or creating a new one. */
export async function findOrCreateByPhone(tenantId: string, name: string, phone: string, tag: string) {
  const found = await prisma.customer.findUnique({ where: { tenantId_phone: { tenantId, phone } } });
  if (found) {
    if (found.archivedAt) await prisma.customer.update({ where: { id: found.id }, data: { archivedAt: null } });
    return found;
  }
  return prisma.customer.create({ data: { tenantId, name, phone, tags: [tag], source: tag } });
}
