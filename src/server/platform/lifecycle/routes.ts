import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { forbidden } from "../../http/errors";
import type { Route } from "../../http/types";
import { parse } from "../../http/validate";
import { audit } from "../audit";
import { sendDueReminders } from "../admin/team";
import * as svc from "./service";

const ADMIN = { roles: ["ADMIN", "SUPER_ADMIN"] } as const;
// Editing what is sent costs the platform money and reaches every salon: super admins only.
const SUPER = { roles: ["SUPER_ADMIN"] } as const;

const fields = {
  name: z.string().trim().min(2, "نام پیام را بنویسید").max(60),
  trigger: z.enum(svc.TRIGGERS),
  days: z.number().int().min(0).max(365),
  title: z.string().trim().min(2, "عنوان را بنویسید").max(80),
  body: z.string().trim().min(2, "متن پیام را بنویسید").max(400),
  href: z.string().trim().max(200).regex(/^(\/(?!\/)[\w\-/?=&.]*)?$/, "نشانی باید یکی از صفحه‌های برنامه باشد"),
  sms: z.boolean(),
  enabled: z.boolean(),
};

function cronAuth(req: Request) {
  const want = process.env.CRON_SECRET, got = req.headers.get("x-cron-secret") ?? "";
  const a = Buffer.from(got), b = Buffer.from(want ?? "");
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) throw forbidden("دسترسی ندارید");
}

export const lifecycleRoutes: Route[] = [
  { method: "GET", path: "/admin/lifecycle", auth: ADMIN, handler: async () => svc.listMessages() },
  { method: "GET", path: "/admin/lifecycle/history", auth: ADMIN, handler: async () => svc.history() },
  {
    method: "POST", path: "/admin/lifecycle", auth: SUPER,
    handler: async (c) => {
      const b = parse(z.object(fields), await c.body());
      const r = await svc.createMessage(b);
      await audit(c.session, "lifecycle.create", "LifecycleMessage", r.id, { name: b.name, sms: b.sms });
      return r;
    },
  },
  {
    method: "PATCH", path: "/admin/lifecycle/:id", auth: SUPER,
    handler: async (c) => {
      const b = parse(z.object(fields).partial().strict(), await c.body());
      await svc.updateMessage(c.params.id, b);
      await audit(c.session, "lifecycle.edit", "LifecycleMessage", c.params.id, b);
      return { ok: true };
    },
  },
  {
    method: "DELETE", path: "/admin/lifecycle/:id", auth: SUPER,
    handler: async (c) => {
      await svc.deleteMessage(c.params.id);
      await audit(c.session, "lifecycle.delete", "LifecycleMessage", c.params.id);
      return { ok: true };
    },
  },
  { method: "POST", path: "/lifecycle/cron/run", auth: "public", handler: async (c) => { cronAuth(c.req); return { ...(await svc.runDue()), reminders: (await sendDueReminders()).sent }; } },
];
