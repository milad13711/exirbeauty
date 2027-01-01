// Automatic messages from the platform to salon managers: the end of a subscription, thank-yous and regular tips.
// Templates live in the database (super admins edit them); every send is recorded and happens once.
import { prisma } from "../../db";
import { notFound } from "../../http/errors";
import { faNum } from "@/lib/fmt";
import { isLapsed } from "../modules/subscription";
import { notify } from "../notify";
import { smsGateway } from "../sms";

export const TRIGGERS = ["EXPIRING", "EXPIRED", "FIRST_PURCHASE", "RENEWAL", "EXTRA_PURCHASE", "TIPS_FREE", "TIPS_PAID"] as const;
export type Trigger = (typeof TRIGGERS)[number];

const DAY = 86_400_000;
const salonSelect = {
  id: true, name: true, status: true, createdAt: true,
  subscription: { select: { status: true, expiresAt: true, plan: { select: { title: true, priceMonthly: true } } } },
  users: { where: { role: "OWNER" }, orderBy: { createdAt: "asc" }, take: 1, select: { name: true, phone: true } },
} as const;
const loadSalons = (id?: string) => prisma.tenant.findMany({ where: { id, status: "ACTIVE" }, select: salonSelect });
type Salon = Awaited<ReturnType<typeof loadSalons>>[number];
type Message = Awaited<ReturnType<typeof prisma.lifecycleMessage.findFirstOrThrow>>;

const faDay = (d: Date) => new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "long" }).format(d);

export function fill(text: string, s: Salon, now = new Date()): string {
  const end = s.subscription?.expiresAt;
  const vars: Record<string, string> = {
    name: s.users[0]?.name ?? "", salon: s.name, plan: s.subscription?.plan.title ?? "",
    days: end ? faNum(Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY))) : "", date: end ? faDay(end) : "",
  };
  return text.replace(/\{(name|salon|plan|days|date)\}/g, (_, k) => vars[k]);
}

/** Claims the send first, so two schedulers (or a retried callback) can never deliver it twice. */
async function deliver(m: Message, s: Salon, dedupeKey: string, now: Date): Promise<boolean> {
  const title = fill(m.title, s, now), body = fill(m.body, s, now);
  const claimed = await prisma.lifecycleSend.createMany({ data: { messageId: m.id, messageName: m.name, trigger: m.trigger, tenantId: s.id, dedupeKey, title, body, createdAt: now }, skipDuplicates: true });
  if (!claimed.count) return false;
  await notify(s.id, { title, body, href: m.href });
  const phone = s.users[0]?.phone;
  if (m.sms && phone) {
    // A text carries the link, because the reader is outside the app.
    const link = m.href ? `\n${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}${m.href}` : "";
    let sms = "SENT";
    try { await smsGateway().send(phone, `اکس بیوتی\n${body}${link}`); } catch (e) { sms = "FAILED"; console.error("[lifecycle] sms failed", e instanceof Error ? e.message : e); }
    await prisma.lifecycleSend.update({ where: { dedupeKey }, data: { sms } });
  }
  return true;
}

const tehranHour = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", hourCycle: "h23" }).format(d));

/** Called by the scheduler every few minutes; sends only in daytime so nobody is woken by a text. */
export async function runDue(now = new Date()): Promise<{ sent: number }> {
  const hour = tehranHour(now);
  if (hour < 9 || hour >= 21) return { sent: 0 };
  const [messages, salons] = await Promise.all([
    prisma.lifecycleMessage.findMany({ where: { enabled: true }, orderBy: { createdAt: "asc" } }),
    loadSalons(),
  ]);
  const of = (t: Trigger) => messages.filter((m) => m.trigger === t);
  let sent = 0;
  for (const s of salons) {
    const sub = s.subscription;
    if (!sub || sub.status === "CANCELED") continue;
    const paid = sub.plan.priceMonthly > 0, lapsed = isLapsed(sub, now.getTime());
    const end = sub.expiresAt?.getTime();
    if (paid && end && !lapsed) {
      // Only the closest reminder that has come due, so several reminders never arrive together.
      const due = of("EXPIRING").filter((m) => end - now.getTime() <= m.days * DAY).sort((a, b) => a.days - b.days)[0];
      if (due && (await deliver(due, s, `${due.id}:${s.id}:${end}`, now))) sent++;
    }
    if (lapsed) {
      // Two days of slack for a scheduler that was down; salons that lapsed long ago are left alone.
      for (const m of of("EXPIRED")) {
        const at = (end ?? now.getTime()) + m.days * DAY;
        if (end && at <= now.getTime() && now.getTime() < at + 2 * DAY && (await deliver(m, s, `${m.id}:${s.id}:${end}`, now))) sent++;
      }
      continue;
    }
    if (await sendTip(s, of(paid ? "TIPS_PAID" : "TIPS_FREE"), now)) sent++;
  }
  return { sent };
}

/** Tips take turns: the one this salon saw longest ago, once its gap since the previous tip has passed. */
async function sendTip(s: Salon, tips: Message[], now: Date): Promise<boolean> {
  if (!tips.length) return false;
  const history = await prisma.lifecycleSend.findMany({ where: { tenantId: s.id, trigger: { in: ["TIPS_FREE", "TIPS_PAID"] } }, orderBy: { createdAt: "desc" }, take: 200, select: { messageId: true, createdAt: true } });
  const seenAt = (id: string) => history.find((h) => h.messageId === id)?.createdAt.getTime() ?? 0;
  const next = [...tips].sort((a, b) => seenAt(a.id) - seenAt(b.id))[0];
  const last = history[0]?.createdAt ?? s.createdAt;
  if (now.getTime() - last.getTime() < Math.max(1, next.days) * DAY) return false;
  return deliver(next, s, `tip:${s.id}:${now.toISOString().slice(0, 10)}`, now);
}

/** Thanks a salon right after a purchase. A failure here must never undo or hide the purchase itself. */
export async function afterPurchase(tenantId: string, ref: string, kind: string, tag: string | null): Promise<void> {
  try {
    const trigger: Trigger = kind === "PLAN" || kind === "LISTING_PLAN" ? (tag === "FIRST" ? "FIRST_PURCHASE" : "RENEWAL") : "EXTRA_PURCHASE";
    const [s] = await loadSalons(tenantId);
    if (!s) return;
    for (const m of await prisma.lifecycleMessage.findMany({ where: { enabled: true, trigger } })) await deliver(m, s, `${m.id}:${ref}`, new Date());
  } catch (e) { console.error("[lifecycle] thank-you failed", e); }
}

// ───────── admin ─────────
export type MessageInput = { name: string; trigger: Trigger; days: number; title: string; body: string; href: string; sms: boolean; enabled: boolean };

export async function listMessages() {
  const [messages, counts] = await Promise.all([
    prisma.lifecycleMessage.findMany({ orderBy: [{ trigger: "asc" }, { days: "asc" }, { createdAt: "asc" }] }),
    prisma.lifecycleSend.groupBy({ by: ["messageId"], _count: { _all: true }, _max: { createdAt: true } }),
  ]);
  const c = new Map(counts.map((x) => [x.messageId, x]));
  return messages.map((m) => ({ ...m, sent: c.get(m.id)?._count._all ?? 0, lastSent: c.get(m.id)?._max.createdAt ?? null }));
}
export const createMessage = (m: MessageInput) => prisma.lifecycleMessage.create({ data: m, select: { id: true } });
export async function updateMessage(id: string, m: Partial<MessageInput>) {
  const r = await prisma.lifecycleMessage.updateMany({ where: { id }, data: m });
  if (!r.count) throw notFound("پیام پیدا نشد");
}
export async function deleteMessage(id: string) {
  const r = await prisma.lifecycleMessage.deleteMany({ where: { id } });
  if (!r.count) throw notFound("پیام پیدا نشد");
}
export async function history() {
  const rows = await prisma.lifecycleSend.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  const salons = await prisma.tenant.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.tenantId))] } }, select: { id: true, name: true } });
  const names = new Map(salons.map((s) => [s.id, s.name]));
  return rows.map((r) => ({ id: r.id, messageName: r.messageName, trigger: r.trigger, tenantId: r.tenantId, salon: names.get(r.tenantId) ?? "—", title: r.title, body: r.body, sms: r.sms, createdAt: r.createdAt }));
}
