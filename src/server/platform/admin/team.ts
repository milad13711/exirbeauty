// The platform's own people (who may sign in to the admin panel) and their reminders.
import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { badRequest, conflict, notFound } from "../../http/errors";
import type { Session } from "../../http/types";
import { smsGateway } from "../sms";

const TEAM = ["ADMIN", "SUPER_ADMIN"] as const;
const member = { id: true, name: true, email: true, phone: true, role: true, active: true, supportPlans: true, passwordHash: true, createdAt: true } as const;

export async function listTeam() {
  const rows = await prisma.user.findMany({ where: { role: { in: [...TEAM] } }, orderBy: { createdAt: "asc" }, select: member });
  return rows.map(({ passwordHash, ...u }) => ({ ...u, hasPassword: !!passwordHash }));
}

/** Names only: who a reminder can be given to. */
export const teamNames = () => prisma.user.findMany({ where: { role: { in: [...TEAM] }, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, supportPlans: true } });

export type MemberInput = { name: string; email: string; phone: string; role: (typeof TEAM)[number]; supportPlans: string[] };

const taken = (e: unknown): never => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("این شماره یا ایمیل قبلاً برای حساب دیگری (مثلاً یک سالن) ثبت شده است", "TAKEN");
  throw e;
};

async function checkPlans(codes: string[]) {
  if (codes.length && (await prisma.plan.count({ where: { code: { in: codes } } })) !== new Set(codes).size) throw badRequest("پلن پیدا نشد");
}

/** No password here: the new person sets their own on the sign-in page, proving the phone. */
export async function addMember(b: MemberInput) {
  await checkPlans(b.supportPlans);
  return prisma.user.create({ data: b, select: { id: true } }).catch(taken);
}

export async function editMember(actor: Session, id: string, b: Partial<MemberInput> & { active?: boolean; resetPassword?: boolean }) {
  const u = await prisma.user.findFirst({ where: { id, role: { in: [...TEAM] } }, select: { id: true } });
  if (!u) throw notFound("کاربر پیدا نشد");
  // Nobody can lock themselves out, so there is always one super admin left.
  if (id === actor.userId && (b.active === false || (b.role && b.role !== actor.role) || b.resetPassword)) throw badRequest("نقش، وضعیت و بازنشانی رمز حساب خودتان را نمی‌توانید تغییر دهید");
  if (b.supportPlans) await checkPlans(b.supportPlans);
  const { resetPassword, ...data } = b;
  await prisma.user.update({ where: { id }, data: { ...data, ...(resetPassword ? { passwordHash: null } : {}) } }).catch(taken);
}

// ── reminders

export const ABOUT = ["tenant", "ticket", "payment", "other"] as const;
export type About = { type: (typeof ABOUT)[number]; id?: string; label?: string };

/** The label and link always come from the record itself, never from the caller. */
async function resolveAbout(a: About): Promise<{ aboutType: string; aboutId: string | null; aboutLabel: string; href: string }> {
  if (a.type === "other") return { aboutType: "other", aboutId: null, aboutLabel: a.label ?? "", href: "" };
  const id = a.id ?? "";
  let found: { label: string; href: string } | null = null;
  if (a.type === "tenant") {
    const t = await prisma.tenant.findUnique({ where: { id }, select: { name: true } });
    if (t) found = { label: t.name, href: `/admin/tenants/${id}` };
  } else if (a.type === "ticket") {
    const t = await prisma.supportTicket.findUnique({ where: { id }, select: { subject: true, tenant: { select: { name: true } } } });
    if (t) found = { label: `${t.subject} · ${t.tenant.name}`, href: `/admin/tickets?t=${id}` };
  } else {
    const p = await prisma.payment.findUnique({ where: { id }, select: { amount: true, tenantId: true } });
    const t = p?.tenantId ? await prisma.tenant.findUnique({ where: { id: p.tenantId }, select: { name: true } }) : null;
    if (p) found = { label: `پرداخت ${p.amount.toLocaleString("fa-IR")} تومان${t ? ` · ${t.name}` : ""}`, href: p.tenantId ? `/admin/tenants/${p.tenantId}` : "/admin/payments" };
  }
  if (!found) throw notFound("موردی که یادآوری به آن وصل است پیدا نشد");
  return { aboutType: a.type, aboutId: id, aboutLabel: found.label, href: found.href };
}

async function checkAssignee(id: string | null | undefined) {
  if (id && !(await prisma.user.count({ where: { id, role: { in: [...TEAM] }, active: true } }))) throw badRequest("مسئول انتخاب‌شده عضو تیم نیست");
}

export async function listReminders() {
  const [open, done, team] = await Promise.all([
    prisma.adminReminder.findMany({ where: { doneAt: null }, orderBy: { dueAt: "asc" }, take: 500 }),
    prisma.adminReminder.findMany({ where: { doneAt: { not: null } }, orderBy: { doneAt: "desc" }, take: 100 }),
    prisma.user.findMany({ where: { role: { in: [...TEAM] } }, select: { id: true, name: true } }),
  ]);
  const names = new Map(team.map((t) => [t.id, t.name]));
  return [...open, ...done].map((r) => ({ ...r, assignee: r.assigneeId ? names.get(r.assigneeId) ?? null : null }));
}

export type ReminderInput = { title: string; note: string; dueAt: string; sms: boolean; assigneeId: string | null; about: About };

export async function addReminder(actor: Session, b: ReminderInput) {
  await checkAssignee(b.assigneeId);
  const { about, dueAt, ...rest } = b;
  return prisma.adminReminder.create({ data: { ...rest, ...(await resolveAbout(about)), dueAt: new Date(dueAt), createdById: actor.userId, createdByName: actor.name }, select: { id: true } });
}

export async function editReminder(id: string, b: { title?: string; note?: string; dueAt?: string; sms?: boolean; assigneeId?: string | null; done?: boolean }) {
  await checkAssignee(b.assigneeId);
  const { done, dueAt, ...rest } = b;
  const r = await prisma.adminReminder.updateMany({
    where: { id },
    // A new time means it may notify again.
    data: { ...rest, ...(dueAt ? { dueAt: new Date(dueAt), notifiedAt: null } : {}), ...(done === undefined ? {} : { doneAt: done ? new Date() : null }) },
  });
  if (!r.count) throw notFound("یادآوری پیدا نشد");
}

export async function removeReminder(id: string) {
  const r = await prisma.adminReminder.deleteMany({ where: { id } });
  if (!r.count) throw notFound("یادآوری پیدا نشد");
}

/** Texts whoever is responsible once a reminder comes due. Claimed first, so it is sent once. */
export async function sendDueReminders(now = new Date()): Promise<{ sent: number }> {
  const due = await prisma.adminReminder.findMany({ where: { sms: true, doneAt: null, notifiedAt: null, dueAt: { lte: now } }, take: 100 });
  let sent = 0;
  for (const r of due) {
    if (!(await prisma.adminReminder.updateMany({ where: { id: r.id, notifiedAt: null }, data: { notifiedAt: now } })).count) continue;
    const who = await prisma.user.findFirst({ where: { id: r.assigneeId ?? r.createdById, active: true, role: { in: [...TEAM] } }, select: { phone: true } });
    if (!who?.phone) continue;
    try { await smsGateway().send(who.phone, `یادآوری اکس بیوتی\n${r.title}${r.aboutLabel ? `\n${r.aboutLabel}` : ""}`); sent++; }
    catch (e) { console.error("[reminder] sms failed", e instanceof Error ? e.message : e); }
  }
  return { sent };
}
