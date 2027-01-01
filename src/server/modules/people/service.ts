// Staff files, contracts, occasions. Every query is scoped by tenantId.
import { createHash } from "node:crypto";
import { prisma } from "../../db";
import { badRequest, conflict, forbidden, notFound } from "../../http/errors";
import type { Session } from "../../http/types";
import { parseDataUrl } from "../../platform/media";
import { assertModuleActive } from "../../platform/modules/service";
import { addDays, tehranNow } from "../calendar/availability";
import { sendSms } from "../sms/service";
import { ymdToJalali } from "@/lib/jalali";
import { birthdayOn, fallsOn } from "./dates";
import { parseOccasion } from "@/lib/occasions";

const day = (s: string | null) => (s ? new Date(`${s}T00:00:00.000Z`) : null);
const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
export const MAX_DOCS_PER_STAFF = 10;

// ───────── who may see a file: the owner side, or the person themself ─────────

const isManager = (s: Session) => s.role === "OWNER" || s.role === "ADMIN" || s.role === "SUPER_ADMIN";
async function staffOf(tenantId: string, staffId: string) {
  const s = await prisma.staff.findFirst({ where: { id: staffId, tenantId }, select: { id: true, name: true, userId: true } });
  if (!s) throw notFound("متخصص پیدا نشد");
  return s;
}
async function readable(tenantId: string, staffId: string, who: Session) {
  const s = await staffOf(tenantId, staffId);
  if (!isManager(who) && s.userId !== who.userId) throw forbidden("این پرونده متعلق به شما نیست", "NOT_YOURS");
  return s;
}

const hashOf = (title: string, body: string) => createHash("sha256").update(`${title}\n${body}`).digest("hex");

export async function file(tenantId: string, staffId: string, who: Session) {
  const s = await readable(tenantId, staffId, who);
  const [p, documents, contracts] = await Promise.all([
    prisma.staffProfile.findFirst({ where: { staffId, tenantId } }),
    prisma.staffDocument.findMany({ where: { tenantId, staffId }, select: { id: true, kind: true, title: true, mime: true, createdAt: true }, orderBy: { createdAt: "desc" } }),
    prisma.staffContract.findMany({ where: { tenantId, staffId }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    staffId, name: s.name,
    profile: { birthDate: ymd(p?.birthDate), startDate: ymd(p?.startDate), instagram: p?.instagram ?? "", nationalId: p?.nationalId ?? "", emergencyPhone: p?.emergencyPhone ?? "" },
    documents,
    contracts: contracts.map(({ tenantId: _t, signedIp: _ip, ...c }) => { void _t; void _ip; return c; }),
  };
}

export async function mine(tenantId: string, who: Session) {
  const s = await prisma.staff.findFirst({ where: { tenantId, userId: who.userId }, select: { id: true } });
  return s ? file(tenantId, s.id, who) : null;
}

export async function saveProfile(tenantId: string, staffId: string, who: Session, b: { birthDate: string | null; startDate: string | null; instagram: string; nationalId: string; emergencyPhone: string }) {
  await staffOf(tenantId, staffId);
  const data = { ...b, instagram: b.instagram.replace(/^@/, ""), birthDate: day(b.birthDate), startDate: day(b.startDate) };
  await prisma.staffProfile.upsert({ where: { staffId }, create: { staffId, tenantId, ...data }, update: data });
  return file(tenantId, staffId, who);
}

// ───────── documents ─────────

export async function addDocument(tenantId: string, staffId: string, b: { kind: string; title: string; dataUrl: string }) {
  await staffOf(tenantId, staffId);
  if ((await prisma.staffDocument.count({ where: { tenantId, staffId } })) >= MAX_DOCS_PER_STAFF) throw conflict("برای هر نفر حداکثر ۱۰ مدرک نگه داشته می‌شود", "TOO_MANY_DOCUMENTS");
  const { mime, bytes } = parseDataUrl(b.dataUrl); // images only; the content must match the type
  const d = await prisma.staffDocument.create({ data: { tenantId, staffId, kind: b.kind, title: b.title, mime, data: new Uint8Array(bytes) } });
  return { id: d.id };
}
export async function readDocument(tenantId: string, id: string, who: Session) {
  const d = await prisma.staffDocument.findFirst({ where: { id, tenantId } });
  if (!d) throw notFound("مدرک پیدا نشد");
  await readable(tenantId, d.staffId, who);
  return { dataUrl: `data:${d.mime};base64,${Buffer.from(d.data).toString("base64")}` };
}
export async function deleteDocument(tenantId: string, id: string) {
  const r = await prisma.staffDocument.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw notFound("مدرک پیدا نشد");
}

// ───────── contracts: the text is fixed once issued; a signed one can never be changed or removed ─────────

export async function addContract(tenantId: string, staffId: string, who: Session, b: { title: string; body: string }) {
  await staffOf(tenantId, staffId);
  const c = await prisma.staffContract.create({ data: { tenantId, staffId, title: b.title, body: b.body, hash: hashOf(b.title, b.body), ownerName: who.name } });
  return { id: c.id };
}
export async function deleteContract(tenantId: string, id: string) {
  const r = await prisma.staffContract.deleteMany({ where: { id, tenantId, signedAt: null } });
  if (!r.count) throw conflict("فقط قرارداد امضانشده قابل حذف است", "SIGNED_OR_MISSING");
}
export async function sign(tenantId: string, id: string, who: Session, ip: string, b: { name: string; signature: string; hash: string }) {
  const c = await prisma.staffContract.findFirst({ where: { id, tenantId } });
  if (!c) throw notFound("قرارداد پیدا نشد");
  const s = await staffOf(tenantId, c.staffId);
  // Only the person's own login (verified by SMS code) may sign: the manager cannot sign for them.
  if (s.userId !== who.userId) throw forbidden("فقط خود شخص می‌تواند این قرارداد را امضا کند", "NOT_SIGNER");
  if (b.hash !== c.hash) throw conflict("متن قرارداد تغییر کرده است؛ دوباره بخوانید", "STALE_CONTRACT");
  const r = await prisma.staffContract.updateMany({ where: { id, signedAt: null }, data: { signedName: b.name, signature: b.signature, signedAt: new Date(), signedIp: ip } });
  if (!r.count) throw conflict("این قرارداد قبلاً امضا شده است", "ALREADY_SIGNED");
  return { ok: true };
}

// ───────── birthdays & occasions ─────────

export async function seedOccasions(tenantId: string) {
  if (await prisma.occasion.count({ where: { tenantId } })) return;
  await prisma.occasion.createMany({ data: [
    { tenantId, title: "نوروز", jm: 1, jd: 1, color: "#2f8a63" },
    { tenantId, title: "شب یلدا", jm: 9, jd: 30, color: "#b3263e" },
  ] });
}

export const occasions = (tenantId: string) => prisma.occasion.findMany({ where: { tenantId }, orderBy: [{ jm: "asc" }, { jd: "asc" }] });
type OccasionIn = { title: string; jm: number; jd: number; jy?: number | null; color: string; smsOwner: boolean; smsStaff: boolean; smsCustomers: boolean; message: string };
export async function addOccasion(tenantId: string, b: OccasionIn) {
  if ((await prisma.occasion.count({ where: { tenantId } })) >= 100) throw conflict("سقف مناسبت‌ها پر است", "TOO_MANY_OCCASIONS");
  if (b.jm > 6 && b.jd > 30) throw badRequest("این ماه ۳۱ روز ندارد");
  return prisma.occasion.create({ data: { tenantId, ...b, jy: b.jy ?? null } });
}
export async function deleteOccasion(tenantId: string, id: string) {
  const r = await prisma.occasion.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw notFound("مناسبت پیدا نشد");
}

export const config = async (tenantId: string) => {
  const c = await prisma.peopleConfig.findUnique({ where: { tenantId } });
  return { birthdayStaff: c?.birthdayStaff ?? false, birthdayOwner: c?.birthdayOwner ?? false };
};
export async function setConfig(tenantId: string, b: { birthdayStaff: boolean; birthdayOwner: boolean }) {
  await prisma.peopleConfig.upsert({ where: { tenantId }, create: { tenantId, ...b }, update: b });
  return b;
}

async function sources(tenantId: string) {
  const [staff, profiles, customers, list] = await Promise.all([
    prisma.staff.findMany({ where: { tenantId, active: true }, select: { id: true, name: true, phone: true, user: { select: { phone: true } } } }),
    prisma.staffProfile.findMany({ where: { tenantId, birthDate: { not: null } }, select: { staffId: true, birthDate: true } }),
    prisma.customer.findMany({ where: { tenantId, archivedAt: null, OR: [{ birthDate: { not: null } }, { occasions: { isEmpty: false } }] }, select: { id: true, name: true, birthDate: true, occasions: true } }),
    occasions(tenantId),
  ]);
  return { staff, profiles, customers, list };
}
type Sources = Awaited<ReturnType<typeof sources>>;
export type DayEvent = { date: string; kind: "staff" | "customer" | "anniversary" | "occasion"; id: string; title: string; color: string };
function eventsOn({ staff, profiles, customers, list }: Sources, date: string): DayEvent[] {
  const year = ymdToJalali(date).jy;
  return [
    ...list.filter((o) => (o.jy === null || o.jy === year) && fallsOn(o.jm, o.jd, date)).map((o) => ({ date, kind: "occasion" as const, id: o.id, title: o.title, color: o.color })),
    ...profiles.filter((p) => birthdayOn(ymd(p.birthDate)!, date)).flatMap((p) => { const s = staff.find((x) => x.id === p.staffId); return s ? [{ date, kind: "staff" as const, id: s.id, title: s.name, color: "" }] : []; }),
    ...customers.filter((c) => c.birthDate && birthdayOn(ymd(c.birthDate)!, date)).map((c) => ({ date, kind: "customer" as const, id: c.id, title: c.name, color: "" })),
    ...customers.flatMap((c) => c.occasions.map(parseOccasion).flatMap((o, i) => (o.jm && fallsOn(o.jm, o.jd, date) ? [{ date, kind: "anniversary" as const, id: `${c.id}:${i}`, title: `${o.title} ${c.name}`, color: "" }] : []))),
  ];
}
export async function events(tenantId: string, from: string, to: string) {
  if (to < from || addDays(from, 45) < to) throw badRequest("بازه‌ی تاریخ نامعتبر است");
  const src = await sources(tenantId);
  const out: DayEvent[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(...eventsOn(src, d));
  return out;
}

// ───────── SMS of the day (scheduler; each message at most once) ─────────

/** Customers' own birthday greeting is the SMS module's «تبریک تولد» scenario; this adds the staff, the manager and occasions. */
export async function runDue(now = tehranNow()) {
  let sent = 0;
  if (now.minute < 9 * 60) return { sent }; // nobody wants a greeting at night
  const tenants = await prisma.tenantModule.findMany({ where: { moduleId: "people" }, select: { tenantId: true } });
  for (const { tenantId } of tenants) {
    try {
      await assertModuleActive(tenantId, "people");
      await assertModuleActive(tenantId, "sms");
      const src = await sources(tenantId);
      const today = eventsOn(src, now.date);
      if (!today.length) continue;
      const cfg = await config(tenantId);
      const [tenant, owner] = await Promise.all([
        prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
        prisma.user.findFirst({ where: { tenantId, role: "OWNER" }, select: { phone: true } }),
      ]);
      const salon = tenant?.name ?? "";
      const phoneOf = (s: Sources["staff"][number]) => s.phone || s.user?.phone || "";
      const send = async (phone: string | null | undefined, text: string, key: string) => {
        if (!phone) return;
        const r = await sendSms(tenantId, { phone, text, kind: "OCCASION", relatedId: `${key}:${now.date}:${phone}` }).catch((e) => { console.error("[people] sms failed", e); return null; });
        if (r?.status === "SENT") sent++;
      };
      for (const e of today.filter((x) => x.kind === "staff")) {
        const s = src.staff.find((x) => x.id === e.id)!;
        if (cfg.birthdayStaff) await send(phoneOf(s), `${s.name} عزیز، تولدت مبارک! از طرف ${salon}`, `bd:${s.id}`);
        if (cfg.birthdayOwner) await send(owner?.phone, `امروز تولد ${s.name} از همکاران ${salon} است.`, `bdo:${s.id}`);
      }
      const born = today.filter((x) => x.kind === "customer");
      if (born.length && cfg.birthdayOwner) await send(owner?.phone, `امروز تولد ${born.map((x) => x.title).slice(0, 5).join("، ")}${born.length > 5 ? " و دیگران" : ""} از مشتریان است.`, "bdc");
      for (const e of today.filter((x) => x.kind === "occasion")) {
        const o = src.list.find((x) => x.id === e.id)!;
        // A wording the salon wrote has not been reviewed, so the company line only carries the standard greeting.
        const text = `${o.title} مبارک! ${salon}`;
        if (o.smsOwner) await send(owner?.phone, text, `oc:${o.id}`);
        if (o.smsStaff) for (const s of src.staff) await send(phoneOf(s), text, `oc:${o.id}`);
        if (o.smsCustomers) {
          const all = await prisma.customer.findMany({ where: { tenantId, archivedAt: null }, select: { phone: true }, take: 2000 });
          for (const c of all) await send(c.phone, text, `oc:${o.id}`);
        }
      }
    } catch (e) {
      console.error("[people] daily run failed for tenant", tenantId, e);
    }
  }
  return { sent };
}
