import { BASE } from "@/lib/basePath";
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import { ownsMedia, parseDataUrl } from "../../platform/media";
import { assertModuleActive } from "../../platform/modules/service";

const KEEP_PHOTOS_MS = 180 * 86_400_000;
const MAX_PHOTOS = 500; // per salon
const mediaUrl = (id: string) => `${BASE}/api/v1/media/${id}`;

export const isOn = (tenantId: string) => assertModuleActive(tenantId, "lookbook").then(() => true, () => false);

type Row = { id: string; serviceId: string; title: string; mediaId: string; priceDelta: number; durationDelta: number };
const view = (s: Row) => ({ id: s.id, serviceId: s.serviceId, title: s.title, priceDelta: s.priceDelta, durationDelta: s.durationDelta, url: mediaUrl(s.mediaId) });

export async function listStyles(tenantId: string) {
  const rows = await prisma.serviceStyle.findMany({ where: { tenantId, archivedAt: null }, orderBy: { createdAt: "asc" }, take: 500 });
  return rows.map(view);
}

export async function createStyle(tenantId: string, b: { serviceId: string; title: string; mediaId: string; priceDelta: number; durationDelta: number }) {
  if (!(await prisma.service.count({ where: { id: b.serviceId, tenantId, archivedAt: null } }))) throw badRequest("خدمت پیدا نشد");
  if (!(await ownsMedia(tenantId, b.mediaId))) throw badRequest("تصویر پیدا نشد");
  return view(await prisma.serviceStyle.create({ data: { tenantId, ...b } }));
}

export async function updateStyle(tenantId: string, id: string, patch: { title?: string; priceDelta?: number; durationDelta?: number }) {
  const r = await prisma.serviceStyle.updateMany({ where: { id, tenantId, archivedAt: null }, data: patch });
  if (!r.count) throw notFound("مدل پیدا نشد");
  return view((await prisma.serviceStyle.findUniqueOrThrow({ where: { id } })));
}

export async function archiveStyle(tenantId: string, id: string) {
  const r = await prisma.serviceStyle.updateMany({ where: { id, tenantId, archivedAt: null }, data: { archivedAt: new Date() } });
  if (!r.count) throw notFound("مدل پیدا نشد");
}

// ── used by the calendar while booking ──

export type Wanted = { styleId?: string; link?: string; photo?: string };
export type Picked = { title: string; priceDelta: number; durationDelta: number; mediaId: string | null; link: string; photo: { mime: string; bytes: Buffer } | null; custom: boolean };

/** Checks the request against the gallery and says what it adds to price and time. Null = nothing asked for. */
export async function pick(tenantId: string, serviceId: string, w: Wanted): Promise<Picked | null> {
  if (!w.styleId && !w.link && !w.photo) return null;
  if (!(await isOn(tenantId))) throw badRequest("انتخاب مدل برای این سالن فعال نیست");
  const style = w.styleId ? await prisma.serviceStyle.findFirst({ where: { id: w.styleId, tenantId, serviceId, archivedAt: null } }) : null;
  if (w.styleId && !style) throw notFound("این مدل دیگر موجود نیست");
  const photo = w.photo ? parseDataUrl(w.photo) : null;
  if (photo && (await prisma.bookingImage.count({ where: { tenantId } })) >= MAX_PHOTOS) throw badRequest("فعلاً امکان ارسال عکس نیست؛ با سالن تماس بگیرید");
  return { title: style?.title ?? "مدل دلخواه مشتری", priceDelta: style?.priceDelta ?? 0, durationDelta: style?.durationDelta ?? 0, mediaId: style?.mediaId ?? null, link: w.link ?? "", photo, custom: !style };
}

export async function attach(tenantId: string, appointmentId: string, p: Picked) {
  let imageId: string | null = null;
  if (p.photo) {
    await prisma.bookingImage.deleteMany({ where: { tenantId, createdAt: { lt: new Date(Date.now() - KEEP_PHOTOS_MS) } } });
    imageId = (await prisma.bookingImage.create({ data: { tenantId, mime: p.photo.mime, data: new Uint8Array(p.photo.bytes) } })).id;
  }
  await prisma.appointmentStyle.create({ data: { appointmentId, tenantId, title: p.title, priceDelta: p.priceDelta, mediaId: p.mediaId, imageId, link: p.link } });
}

// ── what the artist sees ──

export async function booked(tenantId: string, ids: string[]) {
  const rows = await prisma.appointmentStyle.findMany({ where: { tenantId, appointmentId: { in: ids } } });
  return rows.map((r) => ({
    appointmentId: r.appointmentId, title: r.title, extra: r.priceDelta, link: r.link,
    url: r.mediaId ? mediaUrl(r.mediaId) : null,
    photoUrl: r.imageId ? `${BASE}/api/v1/lookbook/photos/${r.imageId}` : null,
  }));
}

export async function readPhoto(tenantId: string, id: string) {
  const p = await prisma.bookingImage.findFirst({ where: { id, tenantId } });
  if (!p) throw notFound("تصویر پیدا نشد");
  return p;
}

/** The artist prices a look (typically the customer's own): the appointment's price follows. */
export async function setExtra(tenantId: string, appointmentId: string, extra: number) {
  const row = await prisma.appointmentStyle.findFirst({ where: { appointmentId, tenantId } });
  const appt = await prisma.appointment.findFirst({ where: { id: appointmentId, tenantId }, include: { sales: { select: { id: true }, take: 1 } } });
  if (!row || !appt) throw notFound("نوبت پیدا نشد");
  if (appt.sales.length || appt.status === "DONE" || appt.status === "CANCELED" || appt.status === "NO_SHOW") throw conflict("قیمت این نوبت دیگر قابل تغییر نیست", "PRICE_LOCKED");
  await prisma.$transaction([
    prisma.appointment.update({ where: { id: appointmentId }, data: { price: Math.max(0, appt.price - row.priceDelta + extra) } }),
    prisma.appointmentStyle.update({ where: { appointmentId }, data: { priceDelta: extra } }),
  ]);
}
