// Money and growth, computed from real payments and salons. Months are Jalali, the way the books are kept.
import { prisma } from "../../db";
import { toJalali } from "@/lib/jalali";
import { salonState, type SalonState } from "./service";

const DAY = 86_400_000;
/** "1405-10" for an instant, in Tehran. */
export function jalaliMonth(d: Date): string {
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(d).split("-").map(Number);
  const j = toJalali(y, m, day);
  return `${j.jy}-${String(j.jm).padStart(2, "0")}`;
}
function lastMonths(n: number, now = new Date()): string[] {
  let [y, m] = jalaliMonth(now).split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(m).padStart(2, "0")}`); if (--m === 0) { m = 12; y--; } }
  return out;
}

/** What a payment was for, as the platform's books see it. Store orders are goods sales, kept apart from SaaS income. */
const GROUP = { PLAN: "subscription", ADDON: "subscription", LISTING_PLAN: "listing", SMS_TOPUP: "sms", PANEL_TOPUP: "sms", SMS_NUMBER: "sms", COURSE: "course", STORE_ORDER: "store" } as const;
export type Income = (typeof GROUP)[keyof typeof GROUP];

const salonsWithSub = () => prisma.tenant.findMany({ select: { id: true, name: true, status: true, createdAt: true, subscription: { select: { status: true, expiresAt: true, plan: { select: { code: true, title: true, priceMonthly: true } } } } } });

export async function report(months = 12) {
  const keys = lastMonths(months);
  const since = new Date(Date.now() - (months + 1) * 31 * DAY);
  const [salons, payments, everPaid, active30, active7] = await Promise.all([
    salonsWithSub(),
    prisma.payment.findMany({ where: { status: "PAID", paidAt: { gte: since } }, select: { kind: true, amount: true, vat: true, paidAt: true, tenantId: true } }),
    prisma.payment.findMany({ where: { status: "PAID", kind: "PLAN", tenantId: { not: null } }, distinct: ["tenantId"], select: { tenantId: true } }),
    prisma.appointment.groupBy({ by: ["tenantId"], where: { createdAt: { gte: new Date(Date.now() - 30 * DAY) } }, _count: { _all: true } }),
    prisma.appointment.groupBy({ by: ["tenantId"], where: { createdAt: { gte: new Date(Date.now() - 7 * DAY) } } }),
  ]);
  const monthly = keys.map((month) => ({ month, subscription: 0, sms: 0, course: 0, listing: 0, store: 0, vat: 0, signups: 0 }));
  const at = new Map(monthly.map((m) => [m.month, m]));
  for (const p of payments) {
    const row = at.get(jalaliMonth(p.paidAt!));
    if (!row) continue;
    row[GROUP[p.kind]] += p.amount;
    row.vat += p.vat;
  }
  for (const s of salons) { const row = at.get(jalaliMonth(s.createdAt)); if (row) row.signups++; }

  const states: Record<SalonState, number> = { ACTIVE: 0, TRIAL: 0, FREE: 0, EXPIRED: 0, CANCELED: 0, SUSPENDED: 0 };
  const byPlan = new Map<string, { code: string; title: string; salons: number; monthlyValue: number }>();
  const payers = new Set(everPaid.map((p) => p.tenantId));
  let mrr = 0, granted = 0;
  for (const s of salons) {
    const state = salonState(s);
    states[state]++;
    const plan = s.subscription?.plan;
    if (!plan || !["ACTIVE", "TRIAL", "FREE"].includes(state)) continue;
    const row = byPlan.get(plan.code) ?? { code: plan.code, title: plan.title, salons: 0, monthlyValue: 0 };
    row.salons++; row.monthlyValue += plan.priceMonthly; byPlan.set(plan.code, row);
    // Recurring revenue counts only salons that have really paid; plans handed out by support are shown apart.
    if (state === "ACTIVE") { if (payers.has(s.id)) mrr += plan.priceMonthly; else granted += plan.priceMonthly; }
  }
  const names = new Map(salons.map((s) => [s.id, s.name]));
  return {
    monthly, states, byPlan: [...byPlan.values()],
    totals: { salons: salons.length, paying: salons.filter((s) => salonState(s) === "ACTIVE" && payers.has(s.id)).length, everPaid: salons.filter((s) => payers.has(s.id)).length, mrr, granted, active7: active7.length, active30: active30.length },
    busiest: [...active30].sort((a, b) => b._count._all - a._count._all).slice(0, 10).map((a) => ({ id: a.tenantId, name: names.get(a.tenantId) ?? "—", appointments: a._count._all })),
    sandbox: process.env.ZARINPAL_SANDBOX === "true",
  };
}

export async function listPayments(status?: "PENDING" | "PAID" | "FAILED" | "CANCELED") {
  const rows = await prisma.payment.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 1000, select: { id: true, tenantId: true, kind: true, tag: true, description: true, amount: true, vat: true, status: true, refId: true, failReason: true, createdAt: true, paidAt: true } });
  const salons = await prisma.tenant.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.tenantId).filter((x): x is string => !!x))] } }, select: { id: true, name: true } });
  const names = new Map(salons.map((s) => [s.id, s.name]));
  return rows.map((r) => ({ ...r, salon: r.tenantId ? names.get(r.tenantId) ?? "—" : null }));
}

/** Money received between two Tehran days (inclusive), split by what was bought and whether it was the first time. */
export async function income(from: string, to: string) {
  const rows = await prisma.payment.groupBy({
    by: ["kind", "tag"],
    where: { status: "PAID", paidAt: { gte: new Date(`${from}T00:00:00+03:30`), lte: new Date(`${to}T23:59:59.999+03:30`) } },
    _count: { _all: true }, _sum: { amount: true, vat: true },
  });
  return rows.map((r) => ({ kind: r.kind, tag: r.tag, count: r._count._all, amount: r._sum.amount ?? 0, vat: r._sum.vat ?? 0 }));
}

/** The front page: what is happening and what is waiting for a person. */
export async function overview() {
  const r = await report(6);
  const week = new Date(Date.now() - 7 * DAY);
  const [newWeek, tickets, reviews, custom, panels, transfers, numbers, listings, network, reminders, salons] = await Promise.all([
    prisma.tenant.count({ where: { createdAt: { gte: week } } }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }),
    prisma.smsScenario.count({ where: { pendingTemplate: { not: null } } }),
    prisma.smsCustomScenario.count({ where: { pendingTemplate: { not: null } } }),
    prisma.smsAccount.count({ where: { panelStatus: "REQUESTED" } }),
    prisma.smsPanelOrder.count({ where: { transferredAt: null } }),
    prisma.smsNumberRequest.count({ where: { status: { in: ["REQUESTED", "DOCS_SENT"] } } }),
    prisma.finderListing.count({ where: { status: "PENDING" } }),
    prisma.networkRequest.count({ where: { status: "SUBMITTED" } }),
    prisma.adminReminder.count({ where: { doneAt: null, dueAt: { lte: new Date() } } }),
    salonsWithSub(),
  ]);
  const expiringSoon = salons
    .filter((s) => ["ACTIVE", "TRIAL"].includes(salonState(s)) && s.subscription?.expiresAt && s.subscription.expiresAt.getTime() - Date.now() <= 14 * DAY)
    .sort((a, b) => a.subscription!.expiresAt!.getTime() - b.subscription!.expiresAt!.getTime())
    .map((s) => ({ id: s.id, name: s.name, plan: s.subscription!.plan.title, expiresAt: s.subscription!.expiresAt! }));
  return {
    ...r, newWeek, expiringSoon,
    queue: { reminders, tickets, smsTexts: reviews + custom, smsPanels: panels, smsTransfers: transfers, smsNumbers: numbers, listings, network },
  };
}
