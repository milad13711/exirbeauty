import type { Route } from "../../http/types";
import { badRequest } from "../../http/errors";
import { parse } from "../../http/validate";
import { audit } from "../../platform/audit";
import { bookedQuery, extraBody, styleBody, stylePatch } from "./schemas";
import * as svc from "./service";

const STAFF_UP = { roles: ["OWNER", "STAFF", "ADMIN", "SUPER_ADMIN"] } as const;
const tid = (t: string | null) => { if (!t) throw badRequest("سالن مشخص نیست (ادمین باید هدر x-tenant-id بفرستد)"); return t; };

// Artists keep their own gallery, so staff may edit it, not only the owner.
export const lookbookRoutes: Route[] = [
  { method: "GET", path: "/lookbook/styles", auth: STAFF_UP, handler: async (c) => svc.listStyles(tid(c.tenantId)) },
  { method: "POST", path: "/lookbook/styles", auth: STAFF_UP, handler: async (c) => svc.createStyle(tid(c.tenantId), parse(styleBody, await c.body())) },
  { method: "PATCH", path: "/lookbook/styles/:id", auth: STAFF_UP, handler: async (c) => svc.updateStyle(tid(c.tenantId), c.params.id, parse(stylePatch, await c.body())) },
  { method: "DELETE", path: "/lookbook/styles/:id", auth: STAFF_UP, handler: async (c) => { await svc.archiveStyle(tid(c.tenantId), c.params.id); return { ok: true }; } },
  { method: "GET", path: "/lookbook/appointments", auth: STAFF_UP, handler: async (c) => svc.booked(tid(c.tenantId), parse(bookedQuery, Object.fromEntries(c.query)).ids) },
  { method: "PUT", path: "/lookbook/appointments/:id/price", auth: STAFF_UP, handler: async (c) => {
      const { extra } = parse(extraBody, await c.body());
      await svc.setExtra(tid(c.tenantId), c.params.id, extra);
      await audit(c.session, "lookbook.price", "Appointment", c.params.id, { tenantId: c.tenantId, extra });
      return { ok: true };
    } },
  { method: "GET", path: "/lookbook/photos/:id", auth: STAFF_UP, handler: async (c) => {
      const p = await svc.readPhoto(tid(c.tenantId), c.params.id);
      return new Response(new Uint8Array(p.data), { headers: { "content-type": p.mime, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" } });
    } },
];
