import { prisma } from "../../db";
import { HttpError, badRequest, conflict, notFound } from "../../http/errors";
import { provisionFromListing } from "../../modules/finder/provision";
import { createEnrollment, quoteCourse } from "../../modules/academy/service";
import { creditBack, debitUpTo, markPaid, orderForPayment, releaseOrder } from "../../modules/shop/service";
import { applyTopup, quoteTopup } from "../../modules/sms/service";
import { markNumberPaid, quoteNumber } from "../../modules/sms/numbers";
import { createPanelOrder, panelActive } from "../../modules/sms/panelAdmin";
import { assertModuleActive, changePlan, getTenantEntitlements, purchaseAddon } from "../modules/service";
import { tagPayment } from "./tag";
import { afterPurchase } from "../lifecycle/service";
import { vatPercent, withVat } from "./vat";
import { zarinpal } from "./zarinpal";

export type PayInput = { kind: "plan"; planCode: string; months: number } | { kind: "addon"; moduleId: string; months: number };

/** The amount is always computed here from DB prices — the client never sends one. */
async function quote(tenantId: string, i: PayInput) {
  if (i.kind === "plan") {
    const plan = await prisma.plan.findUnique({ where: { code: i.planCode } });
    if (!plan || !plan.active) throw notFound("پلن پیدا نشد");
    if (plan.priceMonthly <= 0) throw badRequest("این پلن رایگان است و پرداخت ندارد");
    const price = withVat(plan.priceMonthly * i.months);
    return { amount: price.total, vat: price.vat, description: `اشتراک پلن ${plan.title} — ${i.months} ماه (با ${vatPercent()}٪ مالیات)`, planCode: plan.code };
  }
  const e = await getTenantEntitlements(tenantId);
  const m = e.modules.find((x) => x.id === i.moduleId);
  if (!m) throw notFound("ماژول پیدا نشد");
  if (!m.addonPurchasable || m.price <= 0) throw badRequest("این ماژول خرید تکی ندارد");
  if (m.source === "plan") throw conflict("این ماژول از قبل در پلن شما هست", "ALREADY_IN_PLAN");
  const price = withVat(m.price * i.months);
  return { amount: price.total, vat: price.vat, description: `خرید ماژول ${m.name} — ${i.months} ماه (با ${vatPercent()}٪ مالیات)`, moduleId: m.id };
}

type Begin = { walletUsed?: number; tenantId: string | null; listingId?: string; userId?: string | null; kind: "PLAN" | "ADDON" | "LISTING_PLAN" | "SMS_TOPUP" | "COURSE" | "STORE_ORDER" | "PANEL_TOPUP" | "SMS_NUMBER"; planCode?: string | null; moduleId?: string | null; packageId?: string | null; months: number; amount: number; vat?: number; description: string };

/** Records the payment, asks the gateway for an authority, and returns the URL the customer pays at. */
async function begin(d: Begin) {
  const payment = await prisma.payment.create({
    data: { tenantId: d.tenantId, listingId: d.listingId ?? null, userId: d.userId ?? null, kind: d.kind, planCode: d.planCode ?? null, moduleId: d.moduleId ?? null, packageId: d.packageId ?? null, walletUsed: d.walletUsed ?? 0, months: d.months, amount: d.amount, vat: d.vat ?? 0, description: d.description },
  });
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  try {
    const { authority } = await zarinpal().request({ amount: d.amount, description: d.description, callbackUrl: `${appUrl}/api/v1/payments/zarinpal/callback` });
    await prisma.payment.update({ where: { id: payment.id }, data: { authority } });
    return { paymentId: payment.id, amount: d.amount, paymentUrl: zarinpal().startUrl(authority) };
  } catch (e) {
    console.error("[payments] gateway request failed", e);
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failReason: "GATEWAY_REQUEST" } });
    throw new HttpError(502, "GATEWAY_ERROR", "اتصال به درگاه پرداخت برقرار نشد؛ کمی بعد دوباره تلاش کنید");
  }
}

export async function startPayment(tenantId: string, userId: string | null, i: PayInput) {
  const q = await quote(tenantId, i);
  return begin({ tenantId, userId, kind: i.kind === "plan" ? "PLAN" : "ADDON", planCode: "planCode" in q ? q.planCode : null, moduleId: "moduleId" in q ? q.moduleId : null, months: i.months, amount: q.amount, vat: q.vat, description: q.description });
}

/** Buying SMS credit: the price comes from the package row, never from the client. */
export async function startSmsTopup(tenantId: string, userId: string | null, packageId: string) {
  await assertModuleActive(tenantId, "sms");
  const pkg = await quoteTopup(packageId);
  return begin({ tenantId, userId, kind: "SMS_TOPUP", packageId: pkg.id, months: 1, amount: pkg.price, description: `شارژ پیامک — بسته ${pkg.name}` });
}

/** Credit for the salon's own exirsms panel: VAT on top, and support transfers the credit by hand. */
export async function startPanelTopup(tenantId: string, userId: string | null, packageId: string) {
  await assertModuleActive(tenantId, "sms");
  await panelActive(tenantId);
  const pkg = await quoteTopup(packageId);
  const price = withVat(pkg.price);
  return begin({ tenantId, userId, kind: "PANEL_TOPUP", packageId: pkg.id, months: 1, amount: price.total, vat: price.vat, description: `شارژ پنل اختصاصی پیامک — بسته ${pkg.name} (با ${vatPercent()}٪ مالیات)` });
}

export async function startNumberPayment(tenantId: string, userId: string | null, requestId: string, number: string) {
  await assertModuleActive(tenantId, "sms");
  const q = await quoteNumber(tenantId, requestId, number);
  const price = withVat(q.price);
  return begin({ tenantId, userId, kind: "SMS_NUMBER", packageId: requestId, months: 1, amount: price.total, vat: price.vat, description: `خرید شماره‌ی اختصاصی ${number} (با ${vatPercent()}٪ مالیات)` });
}

/**
 * Renews a plan using whatever the salon wallet holds, then asks for the rest online. The wallet part is debited now and
 * given back if the online payment fails, is canceled, or is never completed (see expireWalletPayments).
 */
export async function startPlanWithWallet(tenantId: string, userId: string | null, planCode: string, months: number) {
  const plan = await prisma.plan.findUnique({ where: { code: planCode } });
  if (!plan || !plan.active) throw notFound("پلن پیدا نشد");
  if (plan.priceMonthly <= 0) throw badRequest("این پلن رایگان است و پرداخت ندارد");
  const { total, vat } = withVat(plan.priceMonthly * months);
  const used = await prisma.$transaction((tx) => debitUpTo(tx, tenantId, total, `اشتراک ${plan.title} — ${months} ماه (بخشی از مبلغ)`));
  if (used >= total) { await changePlan(tenantId, planCode, months); await afterPurchase(tenantId, `wallet:${tenantId}:${Date.now()}`, "PLAN", "RENEWAL"); return { paid: true as const, walletUsed: used }; }
  try {
    const pay = await begin({ tenantId, userId, kind: "PLAN", planCode, months, amount: total - used, vat, description: `اشتراک پلن ${plan.title} — ${months} ماه (با ${vatPercent()}٪ مالیات)`, walletUsed: used });
    return { paid: false as const, walletUsed: used, ...pay };
  } catch (e) { await creditBack(tenantId, used, "بازگشت مبلغ (درگاه در دسترس نبود)"); throw e; }
}

/** Wallet money held against payments that were abandoned for over a day goes back to the salon. */
export async function expireWalletPayments(now = new Date()) {
  const stale = await prisma.payment.findMany({ where: { status: "PENDING", walletUsed: { gt: 0 }, createdAt: { lt: new Date(now.getTime() - 24 * 3_600_000) } }, take: 100 });
  let n = 0;
  for (const p of stale) {
    const claimed = await prisma.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "FAILED", failReason: "EXPIRED" } });
    if (claimed.count === 1 && p.tenantId) { await creditBack(p.tenantId, p.walletUsed, "بازگشت مبلغ (پرداخت آنلاین تکمیل نشد)"); n++; }
  }
  return n;
}

/** A shopper pays for a store order (public; the amount is the order's own total). */
export async function startStoreOrderPayment(order: { id: string; number: number; total: number }) {
  const o = await orderForPayment(order.id);
  return begin({ tenantId: null, userId: null, kind: "STORE_ORDER", packageId: o.id, months: 1, amount: o.total, description: `سفارش فروشگاه اکس بیوتی شماره ${o.number}` });
}

/** Buying an academy course for one person (the price comes from the course row). */
export async function startCoursePayment(who: { userId: string; role: string; tenantId: string }, courseId: string) {
  await assertModuleActive(who.tenantId, "academy");
  const c = await quoteCourse(who, courseId);
  return begin({ tenantId: who.tenantId, userId: who.userId, kind: "COURSE", packageId: c.id, months: 1, amount: c.price, description: `ثبت‌نام در دوره‌ی ${c.title}` });
}

/** A published finder listing pays for its plan; success provisions the salon (see modules/finder/provision.ts). */
export const startListingPayment = (listing: { id: string }, plan: { code: string; title: string; priceMonthly: number }, months: number) =>
  begin({ tenantId: null, listingId: listing.id, kind: "LISTING_PLAN", planCode: plan.code, months, amount: withVat(plan.priceMonthly * months).total, vat: withVat(plan.priceMonthly * months).vat, description: `فعال‌سازی پنل ${plan.title} — ${months} ماه (با ${vatPercent()}٪ مالیات)` });

async function applyEntitlement(p: { id: string; tenantId: string | null; listingId: string | null; kind: "PLAN" | "ADDON" | "LISTING_PLAN" | "SMS_TOPUP" | "COURSE" | "STORE_ORDER" | "PANEL_TOPUP" | "SMS_NUMBER"; userId: string | null; planCode: string | null; moduleId: string | null; packageId: string | null; amount: number; months: number }) {
  if (p.kind === "PLAN" && p.planCode && p.tenantId) await changePlan(p.tenantId, p.planCode, p.months);
  else if (p.kind === "ADDON" && p.moduleId && p.tenantId) await purchaseAddon(p.tenantId, p.moduleId, p.months);
  else if (p.kind === "SMS_TOPUP" && p.packageId && p.tenantId) await applyTopup(p.tenantId, p.packageId, p.id);
  else if (p.kind === "PANEL_TOPUP" && p.packageId && p.tenantId) await createPanelOrder(p.tenantId, p.packageId, p.id, p.amount);
  else if (p.kind === "SMS_NUMBER" && p.packageId && p.tenantId) await markNumberPaid(p.tenantId, p.packageId, p.amount);
  else if (p.kind === "STORE_ORDER" && p.packageId) await markPaid(p.packageId);
  else if (p.kind === "COURSE" && p.packageId && p.tenantId && p.userId) await createEnrollment(p.tenantId, p.userId, p.packageId, p.amount);
  else if (p.kind === "LISTING_PLAN" && p.listingId) await provisionFromListing(p.listingId, p.months);
}

/** Gateway redirect target. Idempotent: a refreshed/replayed callback never applies the purchase twice. */
export async function handleCallback(authority: string, status: string): Promise<{ paymentId: string | null; result: "paid" | "failed" | "canceled" }> {
  const p = await prisma.payment.findUnique({ where: { authority } });
  if (!p) return { paymentId: null, result: "failed" };
  if (p.status === "PAID") return { paymentId: p.id, result: "paid" };
  if (p.status !== "PENDING") return { paymentId: p.id, result: p.status === "CANCELED" ? "canceled" : "failed" };

  if (status !== "OK") {
    const c = await prisma.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "CANCELED" } });
    if (p.kind === "STORE_ORDER" && p.packageId) await releaseOrder(p.packageId);
    if (c.count === 1 && p.walletUsed > 0 && p.tenantId) await creditBack(p.tenantId, p.walletUsed, "بازگشت مبلغ (پرداخت آنلاین لغو شد)");
    return { paymentId: p.id, result: "canceled" };
  }

  let v;
  try {
    v = await zarinpal().verify({ authority, amount: p.amount });
  } catch (e) {
    // Network trouble ≠ failed payment: leave it PENDING so the user can retry the callback / support can reconcile.
    console.error("[payments] verify unreachable", e);
    return { paymentId: p.id, result: "failed" };
  }
  if (v.code !== 100 && v.code !== 101) {
    const f = await prisma.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "FAILED", failReason: `VERIFY_${v.code}` } });
    if (p.kind === "STORE_ORDER" && p.packageId) await releaseOrder(p.packageId);
    if (f.count === 1 && p.walletUsed > 0 && p.tenantId) await creditBack(p.tenantId, p.walletUsed, "بازگشت مبلغ (پرداخت آنلاین ناموفق بود)");
    return { paymentId: p.id, result: "failed" };
  }

  const claimed = await prisma.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "PAID", refId: v.refId, cardPan: v.cardPan, paidAt: new Date() } });
  if (claimed.count === 1) {
    try {
      await applyEntitlement(p);
      // A finder listing gets its salon only now, so the row is read again.
      const done = await prisma.payment.findUniqueOrThrow({ where: { id: p.id }, select: { tenantId: true, kind: true } });
      const tag = await tagPayment(p.id);
      if (done.tenantId) await afterPurchase(done.tenantId, p.id, done.kind, tag);
    } catch (e) {
      // Money was taken but the purchase couldn't be applied — keep PAID and flag it for manual reconciliation.
      console.error("[payments] APPLY FAILED for paid payment", p.id, e);
      await prisma.payment.update({ where: { id: p.id }, data: { failReason: "APPLY_FAILED" } });
    }
  }
  return { paymentId: p.id, result: "paid" };
}

export async function publicStatus(id: string) {
  const p = await prisma.payment.findUnique({ where: { id }, select: { status: true, kind: true, amount: true, refId: true, description: true, failReason: true } });
  if (!p) throw notFound("پرداخت پیدا نشد");
  return p;
}

export const listForTenant = (tenantId: string) =>
  prisma.payment.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, kind: true, planCode: true, moduleId: true, months: true, amount: true, status: true, refId: true, description: true, createdAt: true, paidAt: true } });
