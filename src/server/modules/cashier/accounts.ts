// Cash boxes and bank accounts. Money a specialist takes into their own account is set against their commission.
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { summary } from "./service";
import { tehranNow } from "../calendar/availability";

const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

export const list = (tenantId: string) => prisma.finAccount.findMany({ where: { tenantId }, orderBy: [{ active: "desc" }, { createdAt: "asc" }] });

type Body = { kind: "CASHBOX" | "BANK" | "PERSONAL"; name: string; staffId?: string | null; cardLast4: string };
export async function create(tenantId: string, b: Body) {
  const staffId = b.kind === "PERSONAL" ? (b.staffId ?? null) : null;
  if (staffId && !(await prisma.staff.count({ where: { id: staffId, tenantId } }))) throw badRequest("متخصص پیدا نشد");
  return prisma.finAccount.create({ data: { tenantId, kind: b.kind, name: b.name, staffId, cardLast4: b.cardLast4 } });
}

/** Accounts are switched off, never deleted: old payments keep pointing at them. */
export async function update(tenantId: string, id: string, p: { name?: string; active?: boolean; cardLast4?: string }) {
  const r = await prisma.finAccount.updateMany({ where: { id, tenantId }, data: p });
  if (!r.count) throw notFound("حساب پیدا نشد");
  return prisma.finAccount.findUniqueOrThrow({ where: { id } });
}

/** A given account must be this salon's, switched on, and of a kind that can receive this method. */
export async function assertFits(tenantId: string, pays: { method: string; accountId?: string | null }[]) {
  const ids = [...new Set(pays.map((p) => p.accountId).filter((x): x is string => !!x))];
  if (!ids.length) return;
  const found = new Map((await prisma.finAccount.findMany({ where: { tenantId, id: { in: ids }, active: true } })).map((a) => [a.id, a]));
  for (const p of pays) {
    if (!p.accountId) continue;
    const a = found.get(p.accountId);
    if (!a) throw badRequest("حساب انتخاب‌شده پیدا نشد");
    if ((p.method === "CASH") !== (a.kind === "CASHBOX") || p.method === "WALLET" || p.method === "GIFT") throw badRequest("این حساب با روش پرداخت هم‌خوان نیست");
  }
}

/** Once a salon has bank accounts, a card or online payment has to name one. (Cash without one goes to the main box.) */
export async function assertNamed(tenantId: string, pays: { method: string; accountId?: string | null }[]) {
  if (!pays.some((p) => (p.method === "CARD" || p.method === "ONLINE") && !p.accountId)) return;
  if (await prisma.finAccount.count({ where: { tenantId, active: true, kind: { not: "CASHBOX" } } })) throw conflict("مشخص کنید مبلغ به کدام حساب واریز شد", "ACCOUNT_REQUIRED");
}

export async function report(tenantId: string, from: string, to: string) {
  const range = { gte: day(from), lte: day(to) };
  const [accounts, s, sales, debts, expenses, staff, refunds] = await Promise.all([
    list(tenantId),
    summary(tenantId, from, to), // also validates the range
    prisma.salePayment.findMany({ where: { sale: { tenantId, date: range, OR: [{ status: { not: "VOID" } }, { refunds: { some: {} } }] }, method: { in: ["CASH", "CARD", "ONLINE"] } }, select: { accountId: true, method: true, amount: true } }),
    prisma.debtPayment.findMany({ where: { tenantId, date: range }, select: { accountId: true, method: true, amount: true } }),
    prisma.expense.findMany({ where: { tenantId, date: range }, select: { accountId: true, method: true, amount: true } }),
    prisma.staff.findMany({ where: { tenantId }, select: { id: true, name: true } }),
    prisma.refund.findMany({ where: { tenantId, paidDate: range }, select: { paidAccountId: true, method: true, amount: true } }),
  ]);
  const out = [...expenses, ...refunds.map((r) => ({ accountId: r.paidAccountId, method: r.method!, amount: r.amount }))];
  const total = (rows: { accountId: string | null; amount: number }[], id: string | null) => rows.filter((r) => r.accountId === id).reduce((a, r) => a + r.amount, 0);
  const incoming = [...sales, ...debts];
  const rows = accounts.map((a) => ({ ...a, received: total(incoming, a.id), spent: total(out, a.id) }));
  const loose = (cash: boolean) => total(incoming.filter((r) => (r.method === "CASH") === cash), null) - total(out.filter((r) => (r.method === "CASH") === cash), null);
  // Per specialist: what they earned, less what already sits in their own account (salon costs paid from it count back).
  const settlements = staff.map((p) => {
    const own = rows.filter((a) => a.kind === "PERSONAL" && a.staffId === p.id);
    const commission = s.byStaff.find((x) => x.staffId === p.id)?.commission ?? 0;
    const received = own.reduce((n, a) => n + a.received, 0), spent = own.reduce((n, a) => n + a.spent, 0);
    return { staffId: p.id, name: p.name, commission, received, spent, payable: commission + spent - received };
  }).filter((x) => x.commission || x.received || x.spent);
  return { from, to, accounts: rows, mainCash: loose(true), unassigned: loose(false), settlements };
}

/** Money still owed to customers for voided invoices, and whose account it is sitting in. */
export async function refundsDue(tenantId: string) {
  const [rows, accounts] = await Promise.all([
    prisma.refund.findMany({ where: { tenantId, paidDate: null }, include: { sale: { select: { number: true } } }, orderBy: { createdAt: "asc" }, take: 200 }),
    list(tenantId),
  ]);
  return rows.map((r) => {
    const a = accounts.find((x) => x.id === r.fromAccountId);
    return { id: r.id, code: `F-${r.sale.number}`, customerName: r.customerName, amount: r.amount, fromAccountId: a?.id ?? null, holder: a?.name ?? "سالن", personal: a?.kind === "PERSONAL", cash: a?.kind === "CASHBOX" };
  });
}

export async function payRefund(tenantId: string, id: string, b: { method: "CASH" | "CARD"; accountId?: string | null }) {
  await assertFits(tenantId, [b]);
  await assertNamed(tenantId, [b]);
  const date = tehranNow().date;
  if (await prisma.dayClosing.findUnique({ where: { tenantId_date: { tenantId, date: day(date) } } })) throw conflict("امروز بسته شده است", "DAY_CLOSED", { date });
  const r = await prisma.refund.updateMany({ where: { id, tenantId, paidDate: null }, data: { paidDate: day(date), method: b.method, paidAccountId: b.accountId ?? null } });
  if (!r.count) throw conflict("این مبلغ قبلاً برگردانده شده یا پیدا نشد", "ALREADY_REFUNDED");
  return { ok: true };
}
