import type { Route } from "../../http/types";
import { badRequest } from "../../http/errors";
import { parse } from "../../http/validate";
import { shadeBody } from "./schemas";
import * as svc from "./service";

const STAFF_UP = { roles: ["OWNER", "STAFF", "ADMIN", "SUPER_ADMIN"] } as const;
const tid = (t: string | null) => { if (!t) throw badRequest("سالن مشخص نیست (ادمین باید هدر x-tenant-id بفرستد)"); return t; };

export const tryonRoutes: Route[] = [
  { method: "GET", path: "/tryon/shades", auth: STAFF_UP, handler: async (c) => svc.ownShades(tid(c.tenantId)) },
  { method: "POST", path: "/tryon/shades", auth: STAFF_UP, handler: async (c) => svc.addShade(tid(c.tenantId), parse(shadeBody, await c.body())) },
  { method: "DELETE", path: "/tryon/shades/:id", auth: STAFF_UP, handler: async (c) => { await svc.removeShade(tid(c.tenantId), c.params.id); return { ok: true }; } },
  // The camera page: public, so it checks the salon's module itself. The picture never leaves the phone.
  { method: "GET", path: "/public/salons/:slug/tryon", auth: "public", module: false, handler: async (c) => svc.publicTryOn(c.params.slug) },
];
