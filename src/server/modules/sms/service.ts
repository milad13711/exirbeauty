import { Prisma, type SmsKind } from "@prisma/client";
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { assertModuleActive } from "../../platform/modules/service";
import { smsGateway } from "../../platform/sms";
import { addDays, instantOf, tehranNow, type Now } from "../calendar/availability";
import { panelClient } from "../../platform/sms/panel";
import { unseal } from "../../platform/sms/config";
import { notify } from "../../platform/notify";
import { lineSettings, type LineSettings } from "./lines";
import { MAX_TEXT, SCENARIO_DEFAULTS, SCENARIO_KINDS, dateFa, normalizePhone, packageCredit, parts, render, timeFa, type ScenarioKind } from "./text";

// Every query is scoped by tenantId. Credit is whole toman; a message costs parts × the platform's sell price.

// ───────── platform settings: pricing & packages (admin-editable) ─────────

const PRICING_KEY = "sms.pricing";
export type Pricing = { sell: number };
export async function getPricing(): Promise<Pricing> {
  const row = await prisma.platformSetting.findUnique({ where: { key: PRICING_KEY } });
  const v = (row?.value ?? {}) as Partial<Pricing>;
  return { sell: typeof v.sell === "number" && v.sell > 0 ? v.sell : 190 };
}
export const setPricing = async (p: Pricing) => {
  await prisma.platformSetting.upsert({ where: { key: PRICING_KEY }, create: { key: PRICING_KEY, value: p }, update: { value: p } });
  return p;
};

export const listPackages = (all = false) => prisma.smsPackage.findMany({ where: all ? {} : { active: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] });
export const createPackage = (d: { name: string; price: number; bonusPct: number; sortOrder: number }) => prisma.smsPackage.create({ data: d });
export async function updatePackage(id: string, d: { name?: string; price?: number; bonusPct?: number; sortOrder?: number; active?: boolean }) {
  if (!(await prisma.smsPackage.count({ where: { id } }))) throw notFound("بسته پیدا نشد");
  return prisma.smsPackage.update({ where: { id }, data: d });
}

// ───────── credit and lines ─────────

export type AutoLine = "VIP" | "EVENT" | "PANEL_VIP" | "PANEL_EVENT" | "PANEL_DEDICATED";
export type ManualLine = "VIP" | "EVENT" | "DEDICATED";
export type Line = "VIP" | "EVENT" | "DEDICATED";

const ensure = (tenantId: string) => prisma.smsAccount.upsert({ where: { tenantId }, create: { tenantId }, update: {} });

/** Price of one part on a company line: the base tariff plus that line's markup. */
export const linePrice = (base: number, line: Line, l: LineSettings) => Math.round((base * (100 + (line === "EVENT" ? l.eventPct : line === "VIP" ? l.vipPct : 0))) / 100);

export async function account(tenantId: string) {
  const a = await ensure(tenantId);
  const [pricing, l] = await Promise.all([getPricing(), lineSettings()]);
  let panelCredit: { credit: number; tariff: number } | null = null;
  if (a.panelStatus === "ACTIVE" && a.panelKeyEnc) {
    // The salon's own credit lives at exirsms; if that can't be reached, the rest of the page still works.
    panelCredit = await panelClient().credit(unseal(a.panelKeyEnc)).then((c) => (l.creditUnit === "rial" ? { credit: Math.floor(c.credit / 10), tariff: c.tariff / 10 } : c), () => null);
  }
  return {
    balance: a.balance, lowThreshold: a.lowThreshold, low: a.balance < a.lowThreshold, pricing,
    autoLine: a.autoLine as AutoLine, manualLine: a.manualLine as ManualLine,
    panel: { status: a.panelStatus as "NONE" | "REQUESTED" | "ACTIVE" | "REJECTED", note: a.panelNote, credit: panelCredit, dedicatedNumber: a.dedicatedNumber },
    lines: { eventAvailable: !!l.eventSender, vipPrice: linePrice(pricing.sell, "VIP", l), eventPrice: linePrice(pricing.sell, "EVENT", l), basePrice: pricing.sell },
  };
}
export async function setThreshold(tenantId: string, lowThreshold: number) {
  await prisma.smsAccount.upsert({ where: { tenantId }, create: { tenantId, lowThreshold }, update: { lowThreshold } });
  return account(tenantId);
}

export async function setLines(tenantId: string, p: { autoLine?: AutoLine; manualLine?: ManualLine }) {
  const a = await ensure(tenantId), l = await lineSettings(), panel = a.panelStatus === "ACTIVE";
  const needsPanel = (p.autoLine?.startsWith("PANEL_") ?? false) || p.manualLine !== undefined;
  if (needsPanel && !panel) throw conflict("ابتدا پنل اختصاصی شما باید فعال شود", "PANEL_REQUIRED");
  if ([p.autoLine, p.manualLine].some((x) => x?.endsWith("EVENT")) && !l.eventSender) throw badRequest("خط EVENT هنوز فعال نشده است");
  if ([p.autoLine, p.manualLine].some((x) => x?.endsWith("DEDICATED")) && !a.dedicatedNumber) throw badRequest("هنوز شماره‌ی اختصاصی فعال ندارید");
  await prisma.smsAccount.update({ where: { tenantId }, data: p });
  return account(tenantId);
}

/** «من در exirsms ثبت‌نام و احراز هویت کردم»: support then fetches the salon's key and activates the panel. */
export async function requestPanel(tenantId: string) {
  const a = await ensure(tenantId);
  if (a.panelStatus === "ACTIVE") throw conflict("پنل اختصاصی شما فعال است", "ALREADY_ACTIVE");
  await prisma.smsAccount.update({ where: { tenantId }, data: { panelStatus: "REQUESTED", panelNote: "", panelRequestedAt: new Date() } });
  return account(tenantId);
}

type Tx = Prisma.TransactionClient;
async function addCredit(tx: Tx, tenantId: string, amount: number, kind: "TOPUP" | "BONUS" | "REFUND" | "ADJUST", ref: string | null, note: string) {
  await tx.smsAccount.upsert({ where: { tenantId }, create: { tenantId }, update: {} });
  // Atomic: concurrent credits/debits never lose an update.
  const [{ balance }] = await tx.$queryRaw<{ balance: number }[]>`UPDATE "SmsAccount" SET "balance" = "balance" + ${amount}, "updatedAt" = now() WHERE "tenantId" = ${tenantId} RETURNING "balance"`;
  await tx.smsTx.create({ data: { tenantId, delta: amount, balanceAfter: balance, kind, ref, note } });
  return balance;
}
/** Returns the new balance, or null when there isn't enough credit (nothing changes). */
async function debit(tx: Tx, tenantId: string, amount: number, ref: string): Promise<number | null> {
  const rows = await tx.$queryRaw<{ balance: number }[]>`UPDATE "SmsAccount" SET "balance" = "balance" - ${amount}, "updatedAt" = now() WHERE "tenantId" = ${tenantId} AND "balance" >= ${amount} RETURNING "balance"`;
  if (!rows.length) return null;
  await tx.smsTx.create({ data: { tenantId, delta: -amount, balanceAfter: rows[0].balance, kind: "SEND", ref, note: "" } });
  return rows[0].balance;
}

/** Applied by the payment callback once a top-up is verified (the payment's PAID claim makes this run once). */
export async function applyTopup(tenantId: string, packageId: string, paymentId: string) {
  const pkg = await prisma.smsPackage.findUnique({ where: { id: packageId } });
  if (!pkg) throw notFound("بسته پیدا نشد");
  const total = packageCredit(pkg.price, pkg.bonusPct);
  await prisma.$transaction(async (tx) => {
    await addCredit(tx, tenantId, pkg.price, "TOPUP", paymentId, `بسته ${pkg.name}`);
    if (total > pkg.price) await addCredit(tx, tenantId, total - pkg.price, "BONUS", paymentId, `هدیه بسته ${pkg.name}`);
  });
}

export async function adjust(tenantId: string, delta: number, note: string) {
  if (!(await prisma.tenant.count({ where: { id: tenantId } }))) throw notFound("سالن پیدا نشد");
  try {
    await prisma.$transaction((tx) => addCredit(tx, tenantId, delta, "ADJUST", null, note));
  } catch (e) {
    if (e instanceof Error && e.message.includes("sms_balance_nonneg")) throw conflict("اعتبار نمی‌تواند منفی شود", "NEGATIVE_BALANCE");
    throw e;
  }
  return account(tenantId);
}

export async function quoteTopup(packageId: string) {
  const pkg = await prisma.smsPackage.findUnique({ where: { id: packageId } });
  if (!pkg || !pkg.active) throw notFound("بسته پیدا نشد");
  return pkg;
}

// ───────── sending ─────────

type SendInput = { customerId?: string | null; phone: string; text: string; kind: SmsKind; relatedId?: string | null };
export type SendResult = { status: "SENT" | "FAILED" | "BLOCKED" | "DUPLICATE"; id?: string; cost?: number };

/** A gateway that hangs must not hold up a booking request. */
const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("SMS gateway timeout")), ms))]);

/** Text the salon wrote itself and sends when it likes: never on a company line. */
const FREE_TEXT: SmsKind[] = ["MANUAL", "CAMPAIGN"];

/** Decides which line and whose account a message uses. */
async function route(tenantId: string, kind: SmsKind) {
  const a = await ensure(tenantId), l = await lineSettings();
  const panelOn = a.panelStatus === "ACTIVE" && !!a.panelKeyEnc;
  const manual = FREE_TEXT.includes(kind);
  if (manual && !panelOn) throw conflict("ارسال پیام دلخواه فقط با پنل اختصاصی exirsms ممکن است", "PANEL_REQUIRED");
  const chosen = manual ? a.manualLine : a.autoLine.replace("PANEL_", "");
  const viaPanel = manual || (panelOn && a.autoLine.startsWith("PANEL_"));
  const line: Line = chosen === "DEDICATED" && viaPanel && a.dedicatedNumber ? "DEDICATED" : chosen === "EVENT" && l.eventSender ? "EVENT" : "VIP";
  const sender = line === "DEDICATED" ? a.dedicatedNumber! : line === "EVENT" ? l.eventSender : l.vipSender;
  return { viaPanel, line, sender, key: viaPanel ? unseal(a.panelKeyEnc!) : "", l };
}

/**
 * Reserve → charge → send → settle. The row is created first (a partial unique index makes an automatic message
 * go out at most once per (kind, relatedId)); company-line credit is debited atomically before sending and refunded
 * if the gateway fails. Messages through the salon's own panel are paid there, not from the balance here.
 */
export async function sendSms(tenantId: string, i: SendInput): Promise<SendResult> {
  const phone = normalizePhone(i.phone);
  if (!phone) throw badRequest("شماره موبایل معتبر نیست");
  const text = i.text.trim();
  if (!text || [...text].length > MAX_TEXT) throw badRequest(`متن پیامک باید بین ۱ تا ${MAX_TEXT} کاراکتر باشد`);
  const n = parts(text);
  const r = await route(tenantId, i.kind);
  const cost = r.viaPanel ? 0 : n * linePrice((await getPricing()).sell, r.line, r.l);

  let msg;
  try {
    msg = await prisma.smsMessage.create({ data: { tenantId, customerId: i.customerId ?? null, phone, text, parts: n, cost, kind: i.kind, status: "QUEUED", relatedId: i.relatedId ?? null, line: r.line, viaPanel: r.viaPanel } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { status: "DUPLICATE" };
    throw e;
  }
  if (!r.viaPanel) {
    const charged = await prisma.$transaction((tx) => debit(tx, tenantId, cost, msg.id));
    if (charged === null) {
      await prisma.smsMessage.update({ where: { id: msg.id }, data: { status: "BLOCKED", cost: 0, reason: "NO_CREDIT" } });
      return { status: "BLOCKED", id: msg.id };
    }
  }
  try {
    await withTimeout(r.viaPanel ? panelClient().send(r.key, r.sender, phone, text) : smsGateway().send(phone, text, r.sender ? { sender: r.sender } : undefined), 8000);
    await prisma.smsMessage.update({ where: { id: msg.id }, data: { status: "SENT" } });
    return { status: "SENT", id: msg.id, cost };
  } catch (e) {
    console.error("[sms] gateway send failed", e);
    await prisma.$transaction(async (tx) => {
      if (!r.viaPanel) await addCredit(tx, tenantId, cost, "REFUND", msg.id, "ارسال ناموفق");
      await tx.smsMessage.update({ where: { id: msg.id }, data: { status: "FAILED", cost: 0, reason: "GATEWAY" } });
    });
    return { status: "FAILED", id: msg.id };
  }
}

export async function sendManual(tenantId: string, b: { customerId?: string | null; phone?: string; text: string }) {
  let phone = b.phone, customerId: string | null = null;
  if (b.customerId) {
    const c = await prisma.customer.findFirst({ where: { id: b.customerId, tenantId, archivedAt: null }, select: { id: true, phone: true } });
    if (!c) throw badRequest("مشتری پیدا نشد");
    phone = c.phone; customerId = c.id;
  }
  if (!phone) throw badRequest("مشتری یا شماره را مشخص کنید");
  const r = await sendSms(tenantId, { customerId, phone, text: b.text, kind: "MANUAL" });
  if (r.status === "FAILED") throw new (await import("../../http/errors")).HttpError(502, "SMS_FAILED", "ارسال پیامک ناموفق بود؛ اعتبار پنل اختصاصی خود را بررسی کنید");
  return r;
}

// ───────── scenarios (editable templates) ─────────

export async function scenarios(tenantId: string) {
  const rows = new Map((await prisma.smsScenario.findMany({ where: { tenantId } })).map((r) => [r.kind, r]));
  return SCENARIO_KINDS.map((kind) => {
    const d = SCENARIO_DEFAULTS[kind], r = rows.get(kind);
    return { kind, title: d.title, vars: d.vars, enabled: r?.enabled ?? d.enabled, template: r?.template ?? d.template, pending: r?.pendingTemplate ?? null, reviewNote: r?.reviewNote ?? "", custom: !!r && r.template !== d.template };
  });
}
const checkText = (t: string) => {
  const v = t.trim();
  if (!v || [...v].length > MAX_TEXT) throw badRequest(`متن پیامک باید بین ۱ تا ${MAX_TEXT} کاراکتر باشد`);
  return v;
};
/** Turning a scenario on or off is immediate; new wording goes out only after support approves it. */
export async function putScenario(tenantId: string, kind: string, p: { enabled?: boolean; template?: string }) {
  if (!(SCENARIO_KINDS as string[]).includes(kind)) throw notFound("سناریو پیدا نشد");
  const k = kind as ScenarioKind;
  const cur = (await scenarios(tenantId)).find((s) => s.kind === k)!;
  const text = p.template === undefined ? undefined : checkText(p.template);
  // The approved wording and our own default need no review.
  const ready = text === undefined ? undefined : text === cur.template || text === SCENARIO_DEFAULTS[k].template;
  const data = { enabled: p.enabled ?? cur.enabled, ...(text === undefined ? {} : ready ? { template: text, pendingTemplate: null, reviewNote: "" } : { pendingTemplate: text, reviewNote: "" }) };
  await prisma.smsScenario.upsert({ where: { tenantId_kind: { tenantId, kind: k } }, create: { tenantId, kind: k, template: cur.template, ...data }, update: data });
  return (await scenarios(tenantId)).find((s) => s.kind === k)!;
}

export type Trigger = "AFTER_VISIT" | "BEFORE_APPT" | "INACTIVE";
export const customScenarios = (tenantId: string) => prisma.smsCustomScenario.findMany({ where: { tenantId }, orderBy: { createdAt: "asc" } });
export async function createCustom(tenantId: string, b: { title: string; trigger: Trigger; offset: number; template: string }) {
  if ((await prisma.smsCustomScenario.count({ where: { tenantId } })) >= 20) throw conflict("حداکثر ۲۰ سناریوی دلخواه می‌توانید داشته باشید", "TOO_MANY");
  return prisma.smsCustomScenario.create({ data: { tenantId, title: b.title, trigger: b.trigger, offset: b.offset, pendingTemplate: checkText(b.template) } });
}
export async function patchCustom(tenantId: string, id: string, b: { enabled?: boolean; template?: string }) {
  const cur = await prisma.smsCustomScenario.findFirst({ where: { id, tenantId } });
  if (!cur) throw notFound("سناریو پیدا نشد");
  const text = b.template === undefined ? undefined : checkText(b.template);
  return prisma.smsCustomScenario.update({ where: { id }, data: { enabled: b.enabled, ...(text === undefined ? {} : text === cur.template ? { pendingTemplate: null, reviewNote: "" } : { pendingTemplate: text, reviewNote: "" }) } });
}
export async function deleteCustom(tenantId: string, id: string) {
  if (!(await prisma.smsCustomScenario.deleteMany({ where: { id, tenantId } })).count) throw notFound("سناریو پیدا نشد");
}

// ── support review queue ──

export async function reviewQueue() {
  const [builtIn, custom] = await Promise.all([
    prisma.smsScenario.findMany({ where: { pendingTemplate: { not: null } } }),
    prisma.smsCustomScenario.findMany({ where: { pendingTemplate: { not: null } } }),
  ]);
  const names = await tenantNames([...builtIn, ...custom].map((x) => x.tenantId));
  return [
    ...builtIn.map((x) => ({ id: `${x.tenantId}:${x.kind}`, salon: names.get(x.tenantId) ?? "", title: SCENARIO_DEFAULTS[x.kind as ScenarioKind]?.title ?? x.kind, current: x.template, pending: x.pendingTemplate! })),
    ...custom.map((x) => ({ id: x.id, salon: names.get(x.tenantId) ?? "", title: `${x.title} (سناریوی دلخواه)`, current: x.template ?? "", pending: x.pendingTemplate! })),
  ];
}
export const tenantNames = async (ids: string[]) => new Map((await prisma.tenant.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((t) => [t.id, t.name]));

/** `expected` is the wording support actually read, so a text changed in the meantime is never approved unseen. */
export async function review(id: string, approve: boolean, expected: string, note: string) {
  const [tenantPart, kind] = id.split(":");
  const builtIn = kind ? await prisma.smsScenario.findUnique({ where: { tenantId_kind: { tenantId: tenantPart, kind: kind as SmsKind } } }) : null;
  const custom = kind ? null : await prisma.smsCustomScenario.findUnique({ where: { id } });
  const row = builtIn ?? custom;
  if (!row?.pendingTemplate) throw notFound("درخواستی برای تأیید پیدا نشد");
  if (row.pendingTemplate !== expected) throw conflict("متن در این فاصله عوض شده است؛ دوباره بررسی کنید", "TEXT_CHANGED");
  const data = approve ? { template: row.pendingTemplate, pendingTemplate: null, reviewNote: "" } : { pendingTemplate: null, reviewNote: note || "تأیید نشد" };
  if (builtIn) await prisma.smsScenario.update({ where: { tenantId_kind: { tenantId: tenantPart, kind: kind as SmsKind } }, data });
  else await prisma.smsCustomScenario.update({ where: { id }, data });
  await notify(row.tenantId, { title: approve ? "متن پیامک تأیید شد" : "متن پیامک رد شد", body: approve ? "متن تازه از همین حالا استفاده می‌شود." : note || "برای اصلاح، بخش سناریوها را ببینید.", href: "/sms?tab=scenarios" });
}

/** Sends a scenario message for an appointment, if the salon has that scenario on. */
async function sendScenario(tenantId: string, kind: ScenarioKind, a: ApptCtx, relatedId: string) {
  const s = (await scenarios(tenantId)).find((x) => x.kind === kind)!;
  if (!s.enabled) return null;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } });
  const text = render(s.template, { name: a.customerName, salon: tenant?.name ?? "", service: a.serviceName, staff: a.staffName, date: dateFa(a.date), time: timeFa(a.startMin) });
  return sendSms(tenantId, { customerId: a.customerId, phone: a.phone, text, kind, relatedId });
}

/** Sends a scenario message built by another module (e.g. the review request); null when the salon has that scenario off. */
export async function sendScenarioText(tenantId: string, kind: ScenarioKind, c: { customerId: string; phone: string }, vars: Record<string, string>, relatedId: string) {
  const s = (await scenarios(tenantId)).find((x) => x.kind === kind)!;
  if (!s.enabled) return null;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } });
  return sendSms(tenantId, { customerId: c.customerId, phone: c.phone, text: render(s.template, { salon: tenant?.name ?? "", ...vars }), kind, relatedId });
}

type ApptCtx = { customerId: string; customerName: string; phone: string; serviceName: string; staffName: string; date: string; startMin: number };
async function apptCtx(tenantId: string, id: string): Promise<(ApptCtx & { status: string }) | null> {
  const a = await prisma.appointment.findFirst({ where: { id, tenantId }, include: { customer: { select: { id: true, name: true, phone: true } }, staff: { select: { name: true } } } });
  if (!a) return null;
  return { status: a.status, customerId: a.customer.id, customerName: a.customer.name, phone: a.customer.phone, serviceName: a.serviceName, staffName: a.staff.name, date: a.date.toISOString().slice(0, 10), startMin: a.startMin };
}

// ───────── event reactions (wired in the manifest) ─────────

export async function onAppointmentCreated(tenantId: string, p: Record<string, unknown>) {
  const a = await apptCtx(tenantId, String(p.id));
  if (a?.status === "CONFIRMED") await sendScenario(tenantId, "CONFIRM", a, `${p.id}`);
}
/** An online request: tell the salon's owner by SMS, as long as there is credit. */
export async function onAppointmentRequested(tenantId: string, p: Record<string, unknown>) {
  const a = await apptCtx(tenantId, String(p.id));
  const owner = await prisma.user.findFirst({ where: { tenantId, role: "OWNER", active: true }, select: { phone: true } });
  if (a && owner?.phone) await sendSms(tenantId, { phone: owner.phone, text: `درخواست نوبت تازه: ${a.customerName} — ${a.serviceName}، ${dateFa(a.date)} ساعت ${timeFa(a.startMin)} (${a.staffName})`, kind: "BOOKING_ALERT", relatedId: String(p.id) });
}
/** Someone joined the waitlist from the booking page: tell the owner, as long as there is credit. */
export async function onWaitlistJoined(tenantId: string, p: Record<string, unknown>) {
  const w = await prisma.waitlistEntry.findFirst({ where: { id: String(p.id), tenantId } });
  const owner = await prisma.user.findFirst({ where: { tenantId, role: "OWNER", active: true }, select: { phone: true } });
  if (!w || !owner?.phone) return;
  const svc = await prisma.service.findFirst({ where: { id: w.serviceId, tenantId }, select: { name: true } });
  await sendSms(tenantId, { phone: owner.phone, text: `لیست انتظار: ${w.name} — ${svc?.name ?? ""}، از ${dateFa(w.fromDate.toISOString().slice(0, 10))}. وقتی خالی شد هماهنگ کنید.`, kind: "BOOKING_ALERT", relatedId: w.id });
}
export async function onAppointmentStatus(tenantId: string, p: Record<string, unknown>) {
  const a = await apptCtx(tenantId, String(p.id));
  if (!a) return;
  if (p.to === "CONFIRMED") await sendScenario(tenantId, "CONFIRM", a, `${p.id}`);
  else if (p.to === "CANCELED") await sendScenario(tenantId, "CANCEL", a, `${p.id}`);
  else if (p.to === "DONE") await sendScenario(tenantId, "THANKS", a, `${p.id}`);
}
export async function onAppointmentMoved(tenantId: string, p: Record<string, unknown>) {
  const a = await apptCtx(tenantId, String(p.id));
  if (a && (a.status === "CONFIRMED" || a.status === "PENDING")) await sendScenario(tenantId, "MOVED", a, `${p.id}:${a.date}:${a.startMin}`);
}

// ───────── scheduled work (called by a cron hitting /sms/cron/run) ─────────

/** Reminders for confirmed appointments and birthday greetings. Safe to run as often as you like: each message goes out once. */
export async function runDue(now: Now = tehranNow(), at: Date = new Date()) {
  const out = { reminders: 0, birthdays: 0, custom: 0, skipped: 0 };
  const active = async (tenantId: string) => assertModuleActive(tenantId, "sms").then(() => true, () => false);

  const appts = await prisma.appointment.findMany({
    where: { status: "CONFIRMED", date: { gte: new Date(`${now.date}T00:00:00Z`), lte: new Date(`${addDays(now.date, 1)}T00:00:00Z`) } },
    select: { id: true, tenantId: true },
  });
  const okTenants = new Map<string, boolean>();
  for (const { id, tenantId } of appts) {
    if (!okTenants.has(tenantId)) okTenants.set(tenantId, await active(tenantId));
    if (!okTenants.get(tenantId)) continue;
    const a = await apptCtx(tenantId, id);
    if (!a) continue;
    const mins = (instantOf(a.date, a.startMin).getTime() - at.getTime()) / 60_000;
    if (mins <= 0) continue;
    // Within 2h → the short reminder; within 24h → the day-before one. (A booking made 3h ahead skips the 24h message.)
    const kind = mins <= 120 ? "REMINDER_2" : mins <= 1440 ? "REMINDER_24" : null;
    if (!kind) continue;
    const r = await sendScenario(tenantId, kind, a, id);
    if (r?.status === "SENT") out.reminders++; else out.skipped++;
  }

  const [, m, d] = now.date.split("-").map(Number);
  const birthdays = await prisma.$queryRaw<{ id: string; tenantId: string; name: string; phone: string }[]>`
    SELECT "id", "tenantId", "name", "phone" FROM "Customer" WHERE "archivedAt" IS NULL AND "birthDate" IS NOT NULL AND EXTRACT(MONTH FROM "birthDate") = ${m} AND EXTRACT(DAY FROM "birthDate") = ${d}`;
  for (const c of birthdays) {
    if (!okTenants.has(c.tenantId)) okTenants.set(c.tenantId, await active(c.tenantId));
    if (!okTenants.get(c.tenantId)) continue;
    const s = (await scenarios(c.tenantId)).find((x) => x.kind === "BIRTHDAY")!;
    if (!s.enabled) continue;
    const tenant = await prisma.tenant.findUnique({ where: { id: c.tenantId }, select: { name: true } });
    const r = await sendSms(c.tenantId, { customerId: c.id, phone: c.phone, text: render(s.template, { name: c.name, salon: tenant?.name ?? "" }), kind: "BIRTHDAY", relatedId: `${c.id}:${now.date.slice(0, 4)}` });
    if (r.status === "SENT") out.birthdays++; else out.skipped++;
  }
  await runCustom(now, at, out, async (tenantId) => { if (!okTenants.has(tenantId)) okTenants.set(tenantId, await active(tenantId)); return okTenants.get(tenantId)!; });
  return out;
}

/** The salon's own scenarios, once support has approved their wording. Daytime only. */
async function runCustom(now: Now, at: Date, out: { custom: number; skipped: number }, active: (t: string) => Promise<boolean>) {
  if (now.minute < 9 * 60 || now.minute > 21 * 60) return;
  const list = await prisma.smsCustomScenario.findMany({ where: { enabled: true, template: { not: null } } });
  for (const s of list) {
    if (!(await active(s.tenantId))) continue;
    const salon = (await prisma.tenant.findUnique({ where: { id: s.tenantId }, select: { name: true } }))?.name ?? "";
    const targets: { key: string; customerId: string; phone: string; vars: Record<string, string> }[] = [];
    if (s.trigger === "INACTIVE") {
      const from = new Date(`${addDays(now.date, -s.offset)}T00:00:00+03:30`), to = new Date(from.getTime() + 86_400_000);
      const last = await prisma.customerVisit.groupBy({ by: ["customerId"], where: { tenantId: s.tenantId }, _max: { at: true } });
      const ids = last.filter((v) => v._max.at && v._max.at >= from && v._max.at < to).map((v) => v.customerId);
      const customers = await prisma.customer.findMany({ where: { tenantId: s.tenantId, id: { in: ids }, archivedAt: null }, select: { id: true, name: true, phone: true } });
      for (const c of customers) targets.push({ key: `${s.id}:${c.id}:${now.date}`, customerId: c.id, phone: c.phone, vars: { name: c.name, salon } });
    } else {
      const date = s.trigger === "AFTER_VISIT" ? { equals: new Date(`${addDays(now.date, -s.offset)}T00:00:00Z`) } : { gte: new Date(`${now.date}T00:00:00Z`), lte: new Date(`${addDays(now.date, Math.ceil(s.offset / 24))}T00:00:00Z`) };
      const appts = await prisma.appointment.findMany({ where: { tenantId: s.tenantId, status: s.trigger === "AFTER_VISIT" ? "DONE" : "CONFIRMED", date }, select: { id: true } });
      for (const { id } of appts) {
        const a = await apptCtx(s.tenantId, id);
        if (!a) continue;
        if (s.trigger === "BEFORE_APPT") {
          const mins = (instantOf(a.date, a.startMin).getTime() - at.getTime()) / 60_000;
          if (mins <= 0 || mins > s.offset * 60) continue;
        }
        targets.push({ key: `${s.id}:${id}`, customerId: a.customerId, phone: a.phone, vars: { name: a.customerName, salon, service: a.serviceName, staff: a.staffName, date: dateFa(a.date), time: timeFa(a.startMin) } });
      }
    }
    for (const t of targets) {
      const r = await sendSms(s.tenantId, { customerId: t.customerId, phone: t.phone, text: render(s.template!, t.vars), kind: "CUSTOM", relatedId: t.key });
      if (r.status === "SENT") out.custom++; else if (r.status !== "DUPLICATE") out.skipped++;
    }
  }
}

// ───────── history & stats ─────────

export const messages = (tenantId: string, q: { status?: string; limit: number }) =>
  prisma.smsMessage.findMany({ where: { tenantId, ...(q.status ? { status: q.status as never } : {}) }, orderBy: { createdAt: "desc" }, take: q.limit });
export const transactions = (tenantId: string, limit: number) => prisma.smsTx.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: limit });

export async function stats(tenantId: string, days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const g = await prisma.smsMessage.groupBy({ by: ["status", "kind"], where: { tenantId, createdAt: { gte: since } }, _count: true, _sum: { parts: true, cost: true } });
  const sum = (f: (r: (typeof g)[number]) => boolean, k: "parts" | "cost" | "count") => g.filter(f).reduce((a, r) => a + (k === "count" ? r._count : (r._sum[k] ?? 0)), 0);
  return {
    days,
    sent: sum((r) => r.status === "SENT", "count"), failed: sum((r) => r.status === "FAILED", "count"), blocked: sum((r) => r.status === "BLOCKED", "count"),
    parts: sum((r) => r.status === "SENT", "parts"), spend: sum((r) => r.status === "SENT", "cost"),
    byKind: Object.fromEntries([...new Set(g.map((r) => r.kind))].map((k) => [k, sum((r) => r.kind === k && r.status === "SENT", "count")])),
  };
}
