import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { notify } from "../../platform/notify";
import { smsGateway } from "../../platform/sms";
import { withVat } from "../../platform/payments/vat";
import { panelActive } from "./panelAdmin";
import { tenantNames } from "./service";

// Buying a dedicated sending number: request → support offers numbers → salon pays → form and guild documents →
// support files them with the regulator (about 60 days) → active.

const FORM = "sms.numberForm";
type Offer = { number: string; price: number };
type Upload = { name: string; mime: string; data: string };
const view = { id: true, digits: true, status: true, offers: true, number: true, price: true, note: true, createdAt: true, docs: { select: { id: true, name: true, createdAt: true } } } as const;

export const current = (tenantId: string) => prisma.smsNumberRequest.findFirst({ where: { tenantId }, orderBy: { createdAt: "desc" }, select: view });

export async function request(tenantId: string, digits: string) {
  await panelActive(tenantId);
  const open = await current(tenantId);
  if (open && open.status !== "REJECTED" && open.status !== "ACTIVE") throw conflict("یک درخواست شماره در جریان است", "ALREADY_REQUESTED");
  return prisma.smsNumberRequest.create({ data: { tenantId, digits }, select: view });
}

const find = async (id: string, tenantId?: string) => {
  const r = await prisma.smsNumberRequest.findFirst({ where: { id, ...(tenantId ? { tenantId } : {}) } });
  if (!r) throw notFound("درخواست پیدا نشد");
  return r;
};

/** Tells the salon in the app and by SMS (a platform message, not charged to them). */
async function tell(tenantId: string, title: string, body: string) {
  await notify(tenantId, { title, body, href: "/sms?tab=number" });
  const owner = await prisma.user.findFirst({ where: { tenantId, role: "OWNER" }, select: { phone: true } });
  if (owner?.phone) await smsGateway().send(owner.phone, `اکس بیوتی: ${title}\n${body}`).catch((e) => console.error("[sms] number notice failed", e));
}

export async function offer(id: string, offers: Offer[]) {
  const r = await find(id);
  if (r.status !== "REQUESTED" && r.status !== "OFFERED") throw conflict("در این مرحله نمی‌توان شماره پیشنهاد داد", "BAD_STATE");
  await prisma.smsNumberRequest.update({ where: { id }, data: { offers, status: "OFFERED" } });
  await tell(r.tenantId, "شماره‌های پیشنهادی آماده است", "در بخش پیامک، شماره‌ی دلخواه را انتخاب و پرداخت کنید.");
}

export async function quoteNumber(tenantId: string, id: string, number: string) {
  const r = await find(id, tenantId);
  const o = r.status === "OFFERED" ? (r.offers as Offer[]).find((x) => x.number === number) : undefined;
  if (!o) throw badRequest("این شماره دیگر قابل انتخاب نیست");
  await prisma.smsNumberRequest.update({ where: { id }, data: { number: o.number, price: o.price } });
  return o;
}

export async function markNumberPaid(tenantId: string, id: string, paid: number) {
  const r = await find(id, tenantId);
  // A second checkout may have picked another number meanwhile; the amount paid says which one this was.
  const chosen = (r.offers as Offer[]).find((o) => withVat(o.price).total === paid && o.number === r.number) ?? (r.offers as Offer[]).find((o) => withVat(o.price).total === paid);
  await prisma.smsNumberRequest.update({ where: { id }, data: { status: "PAID", number: chosen?.number ?? r.number, price: chosen?.price ?? r.price } });
}

export async function addDoc(tenantId: string, id: string, f: Upload) {
  const r = await find(id, tenantId);
  if (r.status !== "PAID") throw conflict("در این مرحله نمی‌توان مدرک فرستاد", "BAD_STATE");
  if ((await prisma.smsNumberDoc.count({ where: { requestId: id } })) >= 10) throw conflict("حداکثر ۱۰ فایل", "TOO_MANY");
  const data = Buffer.from(f.data, "base64");
  if (!data.length || data.length > 2_000_000) throw badRequest("حجم هر فایل حداکثر ۲ مگابایت است");
  await prisma.smsNumberDoc.create({ data: { requestId: id, name: f.name, mime: f.mime, data } });
  return current(tenantId);
}

export async function submitDocs(tenantId: string, id: string) {
  const r = await find(id, tenantId);
  if (r.status !== "PAID") throw conflict("در این مرحله نمی‌توان ارسال کرد", "BAD_STATE");
  if (!(await prisma.smsNumberDoc.count({ where: { requestId: id } }))) throw badRequest("ابتدا فرم و مدارک را بارگذاری کنید");
  await prisma.smsNumberRequest.update({ where: { id }, data: { status: "DOCS_SENT" } });
  return current(tenantId);
}

export async function setStatus(id: string, status: "SUBMITTED" | "ACTIVE" | "REJECTED", note: string) {
  const r = await find(id);
  const allowed = { SUBMITTED: ["DOCS_SENT"], ACTIVE: ["SUBMITTED", "DOCS_SENT"], REJECTED: ["REQUESTED", "OFFERED", "PAID", "DOCS_SENT", "SUBMITTED"] }[status];
  if (!allowed.includes(r.status)) throw conflict("این تغییر وضعیت ممکن نیست", "BAD_STATE");
  await prisma.smsNumberRequest.update({ where: { id }, data: { status, note } });
  if (status === "ACTIVE" && r.number) await prisma.smsAccount.update({ where: { tenantId: r.tenantId }, data: { dedicatedNumber: r.number } });
  await tell(r.tenantId, status === "ACTIVE" ? "شماره‌ی اختصاصی شما فعال شد" : status === "SUBMITTED" ? "مدارک برای سازمان تنظیم مقررات ارسال شد" : "درخواست شماره رد شد", status === "ACTIVE" ? `از این پس می‌توانید از ${r.number} ارسال کنید.` : status === "SUBMITTED" ? "تأیید معمولاً حدود ۶۰ روز طول می‌کشد." : note || "برای جزئیات با پشتیبانی تماس بگیرید.");
}

export async function adminList() {
  const list = await prisma.smsNumberRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { ...view, tenantId: true } });
  const names = await tenantNames(list.map((x) => x.tenantId));
  return list.map((x) => ({ ...x, salon: names.get(x.tenantId) ?? "" }));
}

export async function docFile(id: string) {
  const d = await prisma.smsNumberDoc.findUnique({ where: { id } });
  if (!d) throw notFound("فایل پیدا نشد");
  return { name: d.name, mime: d.mime, data: Buffer.from(d.data).toString("base64") };
}
export const saveForm = async (f: Upload) => { await prisma.platformSetting.upsert({ where: { key: FORM }, create: { key: FORM, value: f }, update: { value: f } }); };
export const formFile = async () => ((await prisma.platformSetting.findUnique({ where: { key: FORM } }))?.value ?? null) as Upload | null;
