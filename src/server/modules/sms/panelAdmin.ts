import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { notify } from "../../platform/notify";
import { panelClient } from "../../platform/sms/panel";
import { seal } from "../../platform/sms/config";
import { packageCredit } from "./text";
import { tenantNames } from "./service";

export async function panelActive(tenantId: string) {
  const a = await prisma.smsAccount.findUnique({ where: { tenantId }, select: { panelStatus: true } });
  if (a?.panelStatus !== "ACTIVE") throw conflict("ابتدا پنل اختصاصی شما باید فعال شود", "PANEL_REQUIRED");
}

export async function createPanelOrder(tenantId: string, packageId: string, paymentId: string, paid: number) {
  const pkg = await prisma.smsPackage.findUnique({ where: { id: packageId } });
  if (!pkg) throw notFound("بسته پیدا نشد");
  await prisma.smsPanelOrder.create({ data: { tenantId, paymentId, paid, credit: packageCredit(pkg.price, pkg.bonusPct) } });
}
export const orders = (tenantId: string) => prisma.smsPanelOrder.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 20 });

export async function transferred(id: string) {
  const o = await prisma.smsPanelOrder.findUnique({ where: { id } });
  if (!o || o.transferredAt) throw notFound("سفارش باز پیدا نشد");
  await prisma.smsPanelOrder.update({ where: { id }, data: { transferredAt: new Date() } });
  await notify(o.tenantId, { title: "پنل اختصاصی شارژ شد", body: `${o.credit.toLocaleString("en-US")} تومان به حساب exirsms شما منتقل شد.`, href: "/sms?tab=credit" });
}

/** What support has to act on: panel activations and credit transfers. */
export async function list() {
  const [accounts, open] = await Promise.all([
    prisma.smsAccount.findMany({ where: { panelStatus: { in: ["REQUESTED", "ACTIVE"] } }, orderBy: { panelRequestedAt: "desc" }, take: 200 }),
    prisma.smsPanelOrder.findMany({ where: { transferredAt: null }, orderBy: { createdAt: "asc" } }),
  ]);
  const names = await tenantNames([...accounts, ...open].map((x) => x.tenantId));
  const phones = new Map((await prisma.user.findMany({ where: { tenantId: { in: accounts.map((a) => a.tenantId) }, role: "OWNER" }, select: { tenantId: true, phone: true } })).map((u) => [u.tenantId, u.phone]));
  return {
    panels: accounts.map((a) => ({ tenantId: a.tenantId, salon: names.get(a.tenantId) ?? "", phone: phones.get(a.tenantId) ?? "", status: a.panelStatus, requestedAt: a.panelRequestedAt })),
    orders: open.map((o) => ({ id: o.id, salon: names.get(o.tenantId) ?? "", paid: o.paid, credit: o.credit, createdAt: o.createdAt })),
  };
}

export async function decide(tenantId: string, b: { action: "activate"; apiKey: string } | { action: "reject"; note: string }) {
  const a = await prisma.smsAccount.findUnique({ where: { tenantId } });
  if (!a || a.panelStatus === "NONE") throw notFound("درخواستی برای این سالن نیست");
  if (b.action === "reject") {
    await prisma.smsAccount.update({ where: { tenantId }, data: { panelStatus: "REJECTED", panelNote: b.note, panelKeyEnc: null, autoLine: "VIP" } });
    return notify(tenantId, { title: "پنل اختصاصی فعال نشد", body: b.note, href: "/sms?tab=send" });
  }
  // A wrong key is caught here, not on the salon's first message.
  await panelClient().credit(b.apiKey).catch(() => { throw badRequest("exirsms این توکن را نپذیرفت"); });
  await prisma.smsAccount.update({ where: { tenantId }, data: { panelStatus: "ACTIVE", panelNote: "", panelKeyEnc: seal(b.apiKey) } });
  await notify(tenantId, { title: "پنل اختصاصی پیامک فعال شد", body: "از همین حالا می‌توانید پیام دلخواه بفرستید.", href: "/sms?tab=send" });
}
