import type { Route } from "../../http/types";
import { HttpError, badRequest } from "../../http/errors";
import { parse } from "../../http/validate";
import { audit } from "../../platform/audit";
import { configBody, contractBody, documentBody, occasionBody, profileBody, rangeQuery, signBody } from "./schemas";
import * as svc from "./service";

const STAFF_UP = { roles: ["OWNER", "STAFF", "ADMIN", "SUPER_ADMIN"] } as const;
const OWNER_UP = { roles: ["OWNER", "ADMIN", "SUPER_ADMIN"] } as const;
const tid = (t: string | null) => { if (!t) throw badRequest("سالن مشخص نیست (ادمین باید هدر x-tenant-id بفرستد)"); return t; };

function cronAuth(req: Request) {
  const want = process.env.CRON_SECRET, got = req.headers.get("x-cron-secret") ?? "";
  if (!want || got !== want) throw new HttpError(403, "FORBIDDEN", "دسترسی ندارید");
}

export const peopleRoutes: Route[] = [
  { method: "GET", path: "/people/me", auth: STAFF_UP, handler: async (c) => svc.mine(tid(c.tenantId), c.session!) },
  { method: "GET", path: "/people/staff/:id", auth: STAFF_UP, handler: async (c) => svc.file(tid(c.tenantId), c.params.id, c.session!) },
  { method: "PUT", path: "/people/staff/:id", auth: OWNER_UP, handler: async (c) => svc.saveProfile(tid(c.tenantId), c.params.id, c.session!, parse(profileBody, await c.body())) },
  { method: "POST", path: "/people/staff/:id/documents", auth: OWNER_UP, handler: async (c) => svc.addDocument(tid(c.tenantId), c.params.id, parse(documentBody, await c.body())) },
  { method: "GET", path: "/people/documents/:id", auth: STAFF_UP, handler: async (c) => {
      const r = await svc.readDocument(tid(c.tenantId), c.params.id, c.session!);
      await audit(c.session, "people.document.read", "StaffDocument", c.params.id, { tenantId: c.tenantId });
      return r;
    } },
  { method: "DELETE", path: "/people/documents/:id", auth: OWNER_UP, handler: async (c) => {
      await svc.deleteDocument(tid(c.tenantId), c.params.id);
      await audit(c.session, "people.document.delete", "StaffDocument", c.params.id, { tenantId: c.tenantId });
      return { ok: true };
    } },
  { method: "POST", path: "/people/staff/:id/contracts", auth: OWNER_UP, handler: async (c) => svc.addContract(tid(c.tenantId), c.params.id, c.session!, parse(contractBody, await c.body())) },
  { method: "DELETE", path: "/people/contracts/:id", auth: OWNER_UP, handler: async (c) => { await svc.deleteContract(tid(c.tenantId), c.params.id); return { ok: true }; } },
  { method: "POST", path: "/people/contracts/:id/sign", auth: STAFF_UP, handler: async (c) => {
      const r = await svc.sign(tid(c.tenantId), c.params.id, c.session!, c.ip, parse(signBody, await c.body()));
      await audit(c.session, "people.contract.sign", "StaffContract", c.params.id, { tenantId: c.tenantId });
      return r;
    } },

  { method: "GET", path: "/people/events", auth: STAFF_UP, handler: async (c) => { const q = parse(rangeQuery, Object.fromEntries(c.query)); return svc.events(tid(c.tenantId), q.from, q.to); } },
  { method: "GET", path: "/people/occasions", auth: STAFF_UP, handler: async (c) => svc.occasions(tid(c.tenantId)) },
  { method: "POST", path: "/people/occasions", auth: OWNER_UP, handler: async (c) => svc.addOccasion(tid(c.tenantId), parse(occasionBody, await c.body())) },
  { method: "DELETE", path: "/people/occasions/:id", auth: OWNER_UP, handler: async (c) => { await svc.deleteOccasion(tid(c.tenantId), c.params.id); return { ok: true }; } },
  { method: "GET", path: "/people/config", auth: OWNER_UP, handler: async (c) => svc.config(tid(c.tenantId)) },
  { method: "PUT", path: "/people/config", auth: OWNER_UP, handler: async (c) => svc.setConfig(tid(c.tenantId), parse(configBody, await c.body())) },

  { method: "POST", path: "/people/cron/run", auth: "public", module: false, handler: async (c) => { cronAuth(c.req); return svc.runDue(); } },
];
