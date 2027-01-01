import { z } from "zod";
import { prisma } from "../../db";
import { badRequest } from "../../http/errors";
import { rateLimit } from "../../http/ratelimit";
import type { Route } from "../../http/types";
import { parse } from "../../http/validate";
import { digits } from "@/lib/validate";
import { audit } from "../audit";
import * as admin from "./service";
import * as team from "./team";
import { income, listPayments, overview, report } from "./reports";

const ADMIN = { roles: ["ADMIN", "SUPER_ADMIN"] } as const;
const SUPER = { roles: ["SUPER_ADMIN"] } as const;

const phone = z.string().transform((s) => digits(s).replace(/[\s-]/g, "")).pipe(z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست"));
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر");
const state = z.enum(["ACTIVE", "TRIAL", "FREE", "EXPIRED", "CANCELED", "SUSPENDED", "EXPIRING"]);
const audience = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("plan"), planCode: z.string().min(1).max(40) }),
  z.object({ kind: z.literal("state"), state }),
  z.object({ kind: z.literal("salons"), ids: z.array(z.string().min(1)).min(1).max(500) }),
]);
const message = { title: z.string().trim().min(2, "عنوان را بنویسید").max(80), body: z.string().trim().min(2, "متن اعلان را بنویسید").max(500) };
// Only pages inside the app: an announcement must never send a salon somewhere else.
const href = z.string().trim().max(200).regex(/^(\/(?!\/)[\w\-/?=&.]*)?$/, "نشانی باید یکی از صفحه‌های برنامه باشد، مثل /sms").default("");

const memberFields = {
  name: z.string().trim().min(2, "نام را بنویسید").max(60),
  email: z.string().trim().toLowerCase().email("ایمیل معتبر نیست"),
  phone,
  role: z.enum(["ADMIN", "SUPER_ADMIN"]),
  supportPlans: z.array(z.string().min(1).max(40)).max(20),
};
const reminderFields = {
  title: z.string().trim().min(2, "عنوان یادآوری را بنویسید").max(120),
  note: z.string().trim().max(1000).default(""),
  dueAt: z.string().datetime({ message: "زمان نامعتبر است" }),
  sms: z.boolean().default(false),
  assigneeId: z.string().max(40).nullable().default(null),
};

export const adminRoutes: Route[] = [
  { method: "GET", path: "/admin/overview", auth: ADMIN, handler: async () => overview() },
  { method: "GET", path: "/admin/reports", auth: ADMIN, handler: async (c) => report(parse(z.coerce.number().int().min(1).max(24), c.query.get("months") ?? 12)) },
  { method: "GET", path: "/admin/payments", auth: ADMIN, handler: async (c) => listPayments(parse(z.enum(["PENDING", "PAID", "FAILED", "CANCELED"]).optional(), c.query.get("status") ?? undefined)) },

  {
    method: "GET", path: "/admin/income", auth: ADMIN,
    handler: async (c) => {
      const q = parse(z.object({ from: day, to: day }), Object.fromEntries(c.query));
      return income(q.from, q.to);
    },
  },

  // ── salons
  { method: "GET", path: "/admin/tenants", auth: ADMIN, handler: async () => admin.listSalons() },
  { method: "GET", path: "/admin/tenants/:id", auth: ADMIN, handler: async (c) => admin.salonDetail(c.params.id) },
  {
    method: "PATCH", path: "/admin/tenants/:id", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ name: z.string().trim().min(2).max(80), city: z.string().trim().max(60), suspended: z.boolean() }).partial().strict(), await c.body());
      await admin.editSalon(c.params.id, b);
      await audit(c.session, b.suspended === undefined ? "tenant.edit" : b.suspended ? "tenant.suspend" : "tenant.restore", "Tenant", c.params.id, b);
      return { ok: true };
    },
  },
  {
    method: "PUT", path: "/admin/tenants/:id/subscription", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ planCode: z.string().min(1).max(40), status: z.enum(["ACTIVE", "TRIAL", "CANCELED"]), expiresOn: day.nullable() }), await c.body());
      await admin.setSubscription(c.params.id, b);
      await audit(c.session, "tenant.subscription.set", "Tenant", c.params.id, b);
      return { ok: true };
    },
  },
  {
    method: "PATCH", path: "/admin/tenants/:id/users/:userId", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone, active: z.boolean() }).partial().strict(), await c.body());
      const { previousPhone } = await admin.editSalonUser(c.params.id, c.params.userId, b);
      await audit(c.session, "tenant.user.edit", "Tenant", c.params.id, { userId: c.params.userId, ...b, ...(b.phone ? { previousPhone } : {}) });
      return { ok: true };
    },
  },
  {
    method: "POST", path: "/admin/tenants/:id/modules/:moduleId", auth: ADMIN,
    handler: async (c) => {
      const { months } = parse(z.object({ months: z.number().int().min(1).max(12) }), await c.body());
      await admin.grantModule(c.params.id, c.params.moduleId, months);
      await audit(c.session, "module.addon", "Tenant", c.params.id, { moduleId: c.params.moduleId, months });
      return { ok: true };
    },
  },
  {
    method: "DELETE", path: "/admin/tenants/:id/modules/:moduleId", auth: ADMIN,
    handler: async (c) => {
      await admin.revokeModule(c.params.id, c.params.moduleId);
      await audit(c.session, "module.addon.revoke", "Tenant", c.params.id, { moduleId: c.params.moduleId });
      return { ok: true };
    },
  },
  {
    method: "POST", path: "/admin/tenants/:id/notes", auth: ADMIN,
    handler: async (c) => {
      const { body } = parse(z.object({ body: z.string().trim().min(1).max(1000) }), await c.body());
      if (!(await prisma.tenant.count({ where: { id: c.params.id } }))) throw badRequest("سالن پیدا نشد");
      return prisma.tenantNote.create({ data: { tenantId: c.params.id, authorName: c.session!.name, body }, select: { id: true } });
    },
  },

  // ── plans (the public site and checkout read the same rows)
  { method: "GET", path: "/admin/plans", auth: ADMIN, handler: async () => admin.listPlans() },
  {
    method: "PATCH", path: "/admin/plans/:code", auth: SUPER,
    handler: async (c) => {
      const b = parse(z.object({ title: z.string().trim().min(2).max(30), tagline: z.string().trim().max(120), priceMonthly: z.number().int().min(0).max(1_000_000_000), staff: z.number().int().min(1).max(500), active: z.boolean() }).partial().strict(), await c.body());
      await admin.editPlan(c.params.code, b);
      await audit(c.session, "plan.edit", "Plan", c.params.code, b);
      return { ok: true };
    },
  },

  // ── announcements to salon managers
  { method: "GET", path: "/admin/announcements", auth: ADMIN, handler: async () => admin.listAnnouncements() },
  {
    method: "POST", path: "/admin/announcements/preview", auth: ADMIN,
    handler: async (c) => {
      const r = await admin.resolveAudience(parse(audience, await c.body()));
      return { label: r.label, salons: r.salons.length, withPhone: r.salons.filter((s) => s.phone).length };
    },
  },
  {
    method: "POST", path: "/admin/announcements", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ ...message, href, audience, sms: z.boolean().default(false) }), await c.body());
      // Texts cost the platform money and reach phones: super admins only.
      if (b.sms && c.session!.role !== "SUPER_ADMIN") throw badRequest("ارسال پیامک فقط با حساب مدیر ارشد ممکن است");
      rateLimit(`announce:${c.session!.userId}`, 10, 60 * 60_000);
      const r = await admin.announce(c.session!, b);
      await audit(c.session, "announcement.send", "Announcement", r.id, { title: b.title, recipients: r.recipients, sms: b.sms });
      return r;
    },
  },

  // ── the platform team (only a super admin manages who may sign in here)
  { method: "GET", path: "/admin/team", auth: SUPER, handler: async () => team.listTeam() },
  { method: "GET", path: "/admin/team/names", auth: ADMIN, handler: async () => team.teamNames() },
  {
    method: "POST", path: "/admin/team", auth: SUPER,
    handler: async (c) => {
      const b = parse(z.object(memberFields), await c.body());
      const r = await team.addMember(b);
      await audit(c.session, "team.add", "User", r.id, { name: b.name, role: b.role });
      return r;
    },
  },
  {
    method: "PATCH", path: "/admin/team/:id", auth: SUPER,
    handler: async (c) => {
      const b = parse(z.object({ ...memberFields, active: z.boolean(), resetPassword: z.literal(true) }).partial().strict(), await c.body());
      await team.editMember(c.session!, c.params.id, b);
      await audit(c.session, b.resetPassword ? "team.password.reset" : "team.edit", "User", c.params.id, { role: b.role, active: b.active });
      return { ok: true };
    },
  },

  // ── reminders
  { method: "GET", path: "/admin/reminders", auth: ADMIN, handler: async () => team.listReminders() },
  {
    method: "POST", path: "/admin/reminders", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ ...reminderFields, about: z.object({ type: z.enum(team.ABOUT), id: z.string().max(40).optional(), label: z.string().trim().max(120).optional() }) }), await c.body());
      return team.addReminder(c.session!, b);
    },
  },
  {
    method: "PATCH", path: "/admin/reminders/:id", auth: ADMIN,
    handler: async (c) => {
      // Built without defaults, so an untouched field stays as it is.
      const b = parse(z.object({ title: reminderFields.title, note: z.string().trim().max(1000), dueAt: reminderFields.dueAt, sms: z.boolean(), assigneeId: z.string().max(40).nullable(), done: z.boolean() }).partial().strict(), await c.body());
      await team.editReminder(c.params.id, b);
      return { ok: true };
    },
  },
  { method: "DELETE", path: "/admin/reminders/:id", auth: ADMIN, handler: async (c) => { await team.removeReminder(c.params.id); return { ok: true }; } },

  {
    method: "GET", path: "/admin/audit", auth: ADMIN,
    handler: async (c) => {
      const entity = c.query.get("entity") ?? undefined;
      if (entity && entity.length > 40) throw badRequest("entity نامعتبر");
      const rows = await prisma.auditLog.findMany({ where: { entity }, orderBy: { at: "desc" }, take: 200 });
      const [users, salons] = await Promise.all([
        prisma.user.findMany({ where: { id: { in: rows.map((r) => r.actorId).filter((x): x is string => !!x) } }, select: { id: true, name: true } }),
        prisma.tenant.findMany({ where: { id: { in: rows.filter((r) => r.entity === "Tenant").map((r) => r.entityId!) } }, select: { id: true, name: true } }),
      ]);
      const u = new Map(users.map((x) => [x.id, x.name])), t = new Map(salons.map((x) => [x.id, x.name]));
      return rows.map((r) => ({ ...r, actor: r.actorId ? u.get(r.actorId) ?? null : null, target: r.entity === "Tenant" && r.entityId ? t.get(r.entityId) ?? null : null }));
    },
  },
];
