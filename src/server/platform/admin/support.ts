// Support conversations between a salon and the platform team.
import { z } from "zod";
import { prisma } from "../../db";
import { badRequest, notFound } from "../../http/errors";
import { rateLimit } from "../../http/ratelimit";
import type { Ctx, Route } from "../../http/types";
import { parse } from "../../http/validate";
import { notify } from "../notify";

const SALON = { roles: ["OWNER"] } as const;
const ADMIN = { roles: ["ADMIN", "SUPER_ADMIN"] } as const;
const text = z.string().trim().min(2, "متن پیام را بنویسید").max(2000);
const subject = z.string().trim().min(2, "موضوع را بنویسید").max(100);
const status = z.enum(["OPEN", "ANSWERED", "CLOSED"]);

const salon = (c: Ctx) => { if (!c.tenantId) throw badRequest("سالن مشخص نیست"); return c.tenantId; };
const messages = { orderBy: { createdAt: "asc" }, select: { id: true, fromAdmin: true, authorName: true, body: true, createdAt: true } } as const;
const open = (ticketId: string, n: { subject: string; body: string }) => ({ title: `پاسخ پشتیبانی: ${n.subject}`, body: n.body.slice(0, 160), href: `/support?t=${ticketId}` });

export const supportRoutes: Route[] = [
  // ── the salon's side (still open while suspended: this is how it gets help)
  {
    method: "GET", path: "/support/tickets", auth: SALON, whileSuspended: true,
    handler: async (c) => prisma.supportTicket.findMany({ where: { tenantId: salon(c) }, orderBy: { updatedAt: "desc" }, take: 50, include: { messages } }),
  },
  {
    method: "POST", path: "/support/tickets", auth: SALON, whileSuspended: true,
    handler: async (c) => {
      rateLimit(`ticket:${c.session!.userId}`, 10, 60 * 60_000);
      const b = parse(z.object({ subject, body: text, urgent: z.boolean().default(false) }), await c.body());
      return prisma.supportTicket.create({ data: { tenantId: salon(c), userId: c.session!.userId, subject: b.subject, urgent: b.urgent, messages: { create: { fromAdmin: false, authorName: c.session!.name, body: b.body } } }, select: { id: true } });
    },
  },
  {
    method: "POST", path: "/support/tickets/:id/messages", auth: SALON, whileSuspended: true,
    handler: async (c) => {
      rateLimit(`ticketmsg:${c.session!.userId}`, 30, 60 * 60_000);
      const { body } = parse(z.object({ body: text }), await c.body());
      const t = await prisma.supportTicket.findFirst({ where: { id: c.params.id, tenantId: salon(c) } });
      if (!t) throw notFound("گفتگو پیدا نشد");
      await prisma.supportTicket.update({ where: { id: t.id }, data: { status: "OPEN", messages: { create: { fromAdmin: false, authorName: c.session!.name, body } } } });
      return { ok: true };
    },
  },

  // ── the platform team's side
  {
    method: "GET", path: "/admin/tickets", auth: ADMIN,
    handler: async () => prisma.supportTicket.findMany({ orderBy: { updatedAt: "desc" }, take: 300, include: { messages, tenant: { select: { id: true, name: true, subscription: { select: { plan: { select: { code: true } } } } } } } }),
  },
  // Support may start the conversation too.
  {
    method: "POST", path: "/admin/tickets", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ tenantId: z.string().min(1), subject, body: text }), await c.body());
      if (!(await prisma.tenant.count({ where: { id: b.tenantId } }))) throw notFound("سالن پیدا نشد");
      const t = await prisma.supportTicket.create({ data: { tenantId: b.tenantId, subject: b.subject, status: "ANSWERED", messages: { create: { fromAdmin: true, authorName: c.session!.name, body: b.body } } }, select: { id: true } });
      await notify(b.tenantId, { title: `پیام پشتیبانی: ${b.subject}`, body: b.body.slice(0, 160), href: `/support?t=${t.id}` });
      return t;
    },
  },
  {
    method: "POST", path: "/admin/tickets/:id/messages", auth: ADMIN,
    handler: async (c) => {
      const { body } = parse(z.object({ body: text }), await c.body());
      const t = await prisma.supportTicket.findUnique({ where: { id: c.params.id } });
      if (!t) throw notFound("گفتگو پیدا نشد");
      await prisma.supportTicket.update({ where: { id: t.id }, data: { status: "ANSWERED", messages: { create: { fromAdmin: true, authorName: c.session!.name, body } } } });
      await notify(t.tenantId, open(t.id, { subject: t.subject, body }));
      return { ok: true };
    },
  },
  {
    method: "PATCH", path: "/admin/tickets/:id", auth: ADMIN,
    handler: async (c) => {
      const b = parse(z.object({ status }), await c.body());
      const r = await prisma.supportTicket.updateMany({ where: { id: c.params.id }, data: b });
      if (!r.count) throw notFound("گفتگو پیدا نشد");
      return { ok: true };
    },
  },
];
