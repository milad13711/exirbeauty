// The platform team's view of its customers: salons, subscriptions, money and messages.
import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import type { Session } from "../../http/types";
import { changePlan, getTenantEntitlements, purchaseAddon } from "../modules/service";
import { isLapsed } from "../modules/subscription";
import { notify } from "../notify";
import { smsGateway } from "../sms";

const DAY = 86_400_000;
export type SalonState = "SUSPENDED" | "CANCELED" | "EXPIRED" | "TRIAL" | "FREE" | "ACTIVE";

/** One label per salon, the same everywhere in the admin panel. */
export function salonState(t: { status: string; subscription: { status: string; expiresAt: Date | null; plan: { priceMonthly: number } } | null }): SalonState {
  if (t.status === "SUSPENDED") return "SUSPENDED";
  const s = t.subscription;
  if (!s) return "FREE";
  if (s.status === "CANCELED") return "CANCELED";
  if (isLapsed(s)) return "EXPIRED";
  if (s.status === "TRIAL") return "TRIAL";
  return s.plan.priceMonthly > 0 ? "ACTIVE" : "FREE";
}

const daysLeft = (d: Date | null | undefined) => (d ? Math.ceil((d.getTime() - Date.now()) / DAY) : null);
const expiring = (state: SalonState, left: number | null) => (state === "ACTIVE" || state === "TRIAL") && left !== null && left <= 14;

const listSelect = {
  id: true, name: true, slug: true, city: true, status: true, createdAt: true,
  subscription: { select: { status: true, expiresAt: true, startedAt: true, plan: { select: { code: true, title: true, priceMonthly: true } } } },
  users: { where: { role: "OWNER" }, orderBy: { createdAt: "asc" }, take: 1, select: { id: true, name: true, phone: true } },
} satisfies Prisma.TenantSelect;

export async function listSalons() {
  const [rows, customers, appts, paid] = await Promise.all([
    prisma.tenant.findMany({ select: listSelect, orderBy: { createdAt: "desc" }, take: 2000 }),
    prisma.customer.groupBy({ by: ["tenantId"], _count: { _all: true } }),
    prisma.appointment.groupBy({ by: ["tenantId"], _count: { _all: true }, _max: { createdAt: true } }),
    prisma.payment.groupBy({ by: ["tenantId"], where: { status: "PAID", kind: { not: "STORE_ORDER" } }, _sum: { amount: true } }),
  ]);
  const c = new Map(customers.map((x) => [x.tenantId, x._count._all]));
  const a = new Map(appts.map((x) => [x.tenantId, x]));
  const p = new Map(paid.map((x) => [x.tenantId, x._sum.amount ?? 0]));
  return rows.map((t) => {
    const state = salonState(t), left = daysLeft(t.subscription?.expiresAt);
    return {
      id: t.id, name: t.name, slug: t.slug, city: t.city, createdAt: t.createdAt,
      plan: t.subscription ? { code: t.subscription.plan.code, title: t.subscription.plan.title } : null,
      state, expiresAt: t.subscription?.expiresAt ?? null, daysLeft: left, expiring: expiring(state, left),
      owner: t.users[0] ? { name: t.users[0].name, phone: t.users[0].phone } : null,
      customers: c.get(t.id) ?? 0, appointments: a.get(t.id)?._count._all ?? 0, lastActivity: a.get(t.id)?._max.createdAt ?? null,
      paidTotal: p.get(t.id) ?? 0,
    };
  });
}
export type SalonRow = Awaited<ReturnType<typeof listSalons>>[number];

export async function salonDetail(id: string) {
  const t = await prisma.tenant.findUnique({ where: { id }, select: { ...listSelect, users: { orderBy: [{ role: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, phone: true, role: true, active: true, createdAt: true } }, notes: { orderBy: { createdAt: "desc" }, take: 50 } } });
  if (!t) throw notFound("سالن پیدا نشد");
  const since = new Date(Date.now() - 30 * DAY);
  const [customers, staff, services, appointments, appts30, sales, sms, payments, tickets, ent, history] = await Promise.all([
    prisma.customer.count({ where: { tenantId: id } }),
    prisma.staff.count({ where: { tenantId: id } }),
    prisma.service.count({ where: { tenantId: id } }),
    prisma.appointment.count({ where: { tenantId: id } }),
    prisma.appointment.count({ where: { tenantId: id, createdAt: { gte: since } } }),
    prisma.sale.aggregate({ where: { tenantId: id }, _count: { _all: true } }),
    prisma.smsAccount.findUnique({ where: { tenantId: id }, select: { balance: true, panelStatus: true, dedicatedNumber: true } }),
    prisma.payment.findMany({ where: { tenantId: id }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, kind: true, description: true, amount: true, status: true, createdAt: true, paidAt: true, refId: true } }),
    prisma.supportTicket.findMany({ where: { tenantId: id }, orderBy: { updatedAt: "desc" }, take: 10, select: { id: true, subject: true, status: true, updatedAt: true } }),
    getTenantEntitlements(id),
    prisma.auditLog.findMany({ where: { OR: [{ entity: "Tenant", entityId: id }] }, orderBy: { at: "desc" }, take: 20, select: { id: true, at: true, action: true, actorRole: true } }),
  ]);
  const state = salonState(t), left = daysLeft(t.subscription?.expiresAt);
  const core = new Set((await prisma.module.findMany({ where: { core: true }, select: { id: true } })).map((m) => m.id));
  return {
    id: t.id, name: t.name, slug: t.slug, city: t.city, createdAt: t.createdAt, suspended: t.status === "SUSPENDED",
    state, daysLeft: left,
    subscription: t.subscription && { planCode: t.subscription.plan.code, planTitle: t.subscription.plan.title, status: t.subscription.status, startedAt: t.subscription.startedAt, expiresAt: t.subscription.expiresAt },
    users: t.users, notes: t.notes,
    usage: { customers, staff, services, appointments, appointments30: appts30, invoices: sales._count._all },
    sms: { balance: sms?.balance ?? 0, panelStatus: sms?.panelStatus ?? "NONE", dedicatedNumber: sms?.dedicatedNumber ?? null },
    payments, tickets, history,
    modules: ent.modules.filter((m) => m.scope === "TENANT" && !core.has(m.id)).map((m) => ({ id: m.id, name: m.name, source: m.source ?? null, installed: m.installed, purchasable: m.addonPurchasable, enabled: m.enabled })),
  };
}

export async function editSalon(id: string, patch: { name?: string; city?: string; suspended?: boolean }) {
  const data = { ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.city !== undefined ? { city: patch.city } : {}), ...(patch.suspended !== undefined ? { status: patch.suspended ? "SUSPENDED" as const : "ACTIVE" as const } : {}) };
  const r = await prisma.tenant.updateMany({ where: { id }, data });
  if (!r.count) throw notFound("سالن پیدا نشد");
}

/**
 * The admin's one way to change a subscription. `expiresAt` is always decided here: null means "no end date".
 * (Changing only the plan used to keep an old, already-passed end date, which silently dropped the salon to free.)
 */
export async function setSubscription(id: string, s: { planCode: string; status: "ACTIVE" | "TRIAL" | "CANCELED"; expiresOn: string | null }) {
  const plan = await prisma.plan.findUnique({ where: { code: s.planCode } });
  if (!plan) throw notFound("پلن پیدا نشد");
  // The chosen day is the last valid day, Tehran time.
  const expiresAt = s.expiresOn && plan.priceMonthly > 0 ? new Date(`${s.expiresOn}T23:59:59+03:30`) : null;
  if (expiresAt && s.status !== "CANCELED" && expiresAt.getTime() <= Date.now()) throw badRequest("تاریخ پایان باید امروز یا بعد از آن باشد");
  const current = await prisma.subscription.findUnique({ where: { tenantId: id }, select: { planId: true } });
  if (current?.planId !== plan.id) await changePlan(id, s.planCode);
  await prisma.subscription.upsert({ where: { tenantId: id }, create: { tenantId: id, planId: plan.id, status: s.status, expiresAt }, update: { status: s.status, expiresAt } });
}

/** A free add-on from support, or taking one back. */
export async function grantModule(tenantId: string, moduleId: string, months: number) {
  await purchaseAddon(tenantId, moduleId, months);
}
export async function revokeModule(tenantId: string, moduleId: string) {
  const r = await prisma.tenantModule.updateMany({ where: { tenantId, moduleId, addon: true }, data: { addon: false, addonUntil: null, installed: false } });
  if (!r.count) throw conflict("این ماژول به‌صورت جداگانه به سالن داده نشده است", "NOT_ADDON");
}

export async function editSalonUser(tenantId: string, userId: string, patch: { name?: string; phone?: string; active?: boolean }) {
  const u = await prisma.user.findFirst({ where: { id: userId, tenantId, role: { in: ["OWNER", "STAFF"] } } });
  if (!u) throw notFound("کاربر پیدا نشد");
  if (patch.phone && patch.phone !== u.phone && (await prisma.user.count({ where: { phone: patch.phone } }))) throw conflict("این شماره قبلاً ثبت شده", "PHONE_TAKEN");
  await prisma.user.update({ where: { id: u.id }, data: patch });
  return { previousPhone: u.phone };
}

// ───────── plans ─────────

export async function listPlans() {
  const [plans, salons] = await Promise.all([
    prisma.plan.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.tenant.findMany({ select: { status: true, subscription: { select: { status: true, expiresAt: true, planId: true, plan: { select: { priceMonthly: true } } } } } }),
  ]);
  return plans.map((p) => {
    const live = salons.filter((t) => t.subscription?.planId === p.id && ["ACTIVE", "TRIAL", "FREE"].includes(salonState(t)));
    return { code: p.code, title: p.title, tagline: p.tagline, priceMonthly: p.priceMonthly, active: p.active, staff: Number((p.limits as Record<string, unknown>)?.staff ?? 1), salons: live.length, monthlyValue: live.length * p.priceMonthly };
  });
}

export async function editPlan(code: string, patch: { title?: string; tagline?: string; priceMonthly?: number; staff?: number; active?: boolean }) {
  const p = await prisma.plan.findUnique({ where: { code } });
  if (!p) throw notFound("پلن پیدا نشد");
  if (code === "free" && (patch.priceMonthly || patch.active === false)) throw conflict("پلن رایگان همیشه رایگان و فعال می‌ماند", "FREE_PLAN");
  const { staff, ...rest } = patch;
  await prisma.plan.update({ where: { code }, data: { ...rest, ...(staff !== undefined ? { limits: { ...(p.limits as Prisma.JsonObject), staff } } : {}) } });
}

// ───────── announcements to salon managers ─────────

export type Audience = { kind: "all" } | { kind: "plan"; planCode: string } | { kind: "state"; state: SalonState | "EXPIRING" } | { kind: "salons"; ids: string[] };

const STATE_LABEL: Record<SalonState | "EXPIRING", string> = { ACTIVE: "اشتراک فعال", TRIAL: "آزمایشی", FREE: "رایگان", EXPIRED: "منقضی‌شده", CANCELED: "لغوشده", SUSPENDED: "تعلیق‌شده", EXPIRING: "رو به پایان (۱۴ روز)" };

/** Suspended salons are only reached when they are picked by name or by that state. */
export async function resolveAudience(a: Audience) {
  const rows = await prisma.tenant.findMany({ select: listSelect, orderBy: { createdAt: "desc" } });
  const withState = rows.map((t) => ({ t, state: salonState(t) }));
  const open = withState.filter((x) => x.state !== "SUSPENDED");
  const pick = a.kind === "all" ? open
    : a.kind === "plan" ? open.filter((x) => x.t.subscription?.plan.code === a.planCode)
    : a.kind === "salons" ? withState.filter((x) => a.ids.includes(x.t.id))
    : a.state === "EXPIRING" ? open.filter((x) => expiring(x.state, daysLeft(x.t.subscription?.expiresAt)))
    : withState.filter((x) => x.state === a.state);
  const label = a.kind === "all" ? "همه‌ی سالن‌ها"
    : a.kind === "plan" ? `پلن ${pick[0]?.t.subscription?.plan.title ?? a.planCode}`
    : a.kind === "state" ? `سالن‌های ${STATE_LABEL[a.state]}`
    : pick.length === 1 ? pick[0].t.name : `${pick.length} سالن انتخابی`;
  return { label, salons: pick.map((x) => ({ id: x.t.id, name: x.t.name, phone: x.t.users[0]?.phone ?? null })) };
}

export async function announce(actor: Session, input: { title: string; body: string; href: string; audience: Audience; sms: boolean }) {
  const { label, salons } = await resolveAudience(input.audience);
  if (!salons.length) throw badRequest("هیچ سالنی در این گروه نیست");
  const row = await prisma.announcement.create({ data: { title: input.title, body: input.body, href: input.href, audience: label, recipients: salons.length, sms: input.sms, authorName: actor.name } });
  for (const s of salons) await notify(s.id, { title: input.title, body: input.body, href: input.href, announcementId: row.id });
  // The provider is slow, so texts go out after the response; the history shows how many got through.
  if (input.sms) void sendAnnouncementSms(row.id, salons.map((s) => s.phone).filter((p): p is string => !!p), `اکس بیوتی\n${input.title}\n${input.body}`);
  return { id: row.id, recipients: salons.length };
}

export async function sendAnnouncementSms(id: string, phones: string[], text: string) {
  let sent = 0, failed = 0;
  for (const phone of phones) {
    try { await smsGateway().send(phone, text); sent++; }
    catch (e) { failed++; console.error("[announce] sms failed", e instanceof Error ? e.message : e); }
    await prisma.announcement.update({ where: { id }, data: { smsSent: sent, smsFailed: failed } });
  }
}

export async function listAnnouncements() {
  const [rows, read] = await Promise.all([
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.notification.groupBy({ by: ["announcementId"], where: { announcementId: { not: null }, userId: null, readAt: { not: null } }, _count: { _all: true } }),
  ]);
  const m = new Map(read.map((x) => [x.announcementId, x._count._all]));
  return rows.map((r) => ({ ...r, read: m.get(r.id) ?? 0 }));
}
