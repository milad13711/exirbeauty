import { timingSafeEqual } from "node:crypto";
import type { Route } from "../../http/types";
import { badRequest, forbidden } from "../../http/errors";
import { parse } from "../../http/validate";
import { audit } from "../../platform/audit";
import { startSmsTopup } from "../../platform/payments/service";
import { startNumberPayment, startPanelTopup } from "../../platform/payments/service";
import { adjustBody, chooseBody, customBody, customPatch, fileBody, lineSettingsBody, linesBody, listQuery, numberBody, numberStatus, offersBody, packageBody, packagePatch, panelDecision, pricingBody, reviewBody, scenarioBody, sendBody, statsQuery, thresholdBody, topupBody } from "./schemas";
import { lineSettings, saveLineSettings } from "./lines";
import * as num from "./numbers";
import * as panel from "./panelAdmin";
import * as svc from "./service";

const OWNER_UP = { roles: ["OWNER", "ADMIN", "SUPER_ADMIN"] } as const;
const STAFF_UP = { roles: ["OWNER", "STAFF", "ADMIN", "SUPER_ADMIN"] } as const;
const ADMIN = { roles: ["ADMIN", "SUPER_ADMIN"] } as const;
const tid = (t: string | null) => { if (!t) throw badRequest("سالن مشخص نیست (ادمین باید هدر x-tenant-id بفرستد)"); return t; };

/** Cron callers authenticate with a shared secret (header x-cron-secret); without CRON_SECRET configured the endpoint is closed. */
function cronAuth(req: Request) {
  const want = process.env.CRON_SECRET, got = req.headers.get("x-cron-secret") ?? "";
  const a = Buffer.from(got), b = Buffer.from(want ?? "");
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) throw forbidden("دسترسی ندارید");
}

export const smsRoutes: Route[] = [
  { method: "GET", path: "/sms/account", auth: STAFF_UP, handler: async (c) => svc.account(tid(c.tenantId)) },
  { method: "PATCH", path: "/sms/account", auth: OWNER_UP, handler: async (c) => svc.setThreshold(tid(c.tenantId), parse(thresholdBody, await c.body()).lowThreshold) },
  { method: "GET", path: "/sms/packages", auth: STAFF_UP, handler: async () => svc.listPackages() },
  { method: "POST", path: "/sms/topup", auth: OWNER_UP, handler: async (c) => startSmsTopup(tid(c.tenantId), c.session!.userId, parse(topupBody, await c.body()).packageId) },

  { method: "POST", path: "/sms/send", auth: STAFF_UP, handler: async (c) => svc.sendManual(tid(c.tenantId), parse(sendBody, await c.body())) },
  { method: "GET", path: "/sms/messages", auth: STAFF_UP, handler: async (c) => { const q = parse(listQuery, Object.fromEntries(c.query)); return svc.messages(tid(c.tenantId), q); } },
  { method: "GET", path: "/sms/transactions", auth: OWNER_UP, handler: async (c) => svc.transactions(tid(c.tenantId), 100) },
  { method: "GET", path: "/sms/stats", auth: OWNER_UP, handler: async (c) => svc.stats(tid(c.tenantId), parse(statsQuery, Object.fromEntries(c.query)).days) },

  { method: "GET", path: "/sms/scenarios", auth: STAFF_UP, handler: async (c) => svc.scenarios(tid(c.tenantId)) },
  { method: "PUT", path: "/sms/scenarios/:kind", auth: OWNER_UP, handler: async (c) => svc.putScenario(tid(c.tenantId), c.params.kind.toUpperCase(), parse(scenarioBody, await c.body())) },

  { method: "PUT", path: "/sms/lines", auth: OWNER_UP, handler: async (c) => svc.setLines(tid(c.tenantId), parse(linesBody, await c.body())) },
  { method: "GET", path: "/sms/custom", auth: STAFF_UP, handler: async (c) => svc.customScenarios(tid(c.tenantId)) },
  { method: "POST", path: "/sms/custom", auth: OWNER_UP, handler: async (c) => svc.createCustom(tid(c.tenantId), parse(customBody, await c.body())) },
  { method: "PATCH", path: "/sms/custom/:id", auth: OWNER_UP, handler: async (c) => svc.patchCustom(tid(c.tenantId), c.params.id, parse(customPatch, await c.body())) },
  { method: "DELETE", path: "/sms/custom/:id", auth: OWNER_UP, handler: async (c) => { await svc.deleteCustom(tid(c.tenantId), c.params.id); } },

  // The salon's own panel on exirsms and a dedicated number.
  { method: "POST", path: "/sms/panel/request", auth: OWNER_UP, handler: async (c) => svc.requestPanel(tid(c.tenantId)) },
  { method: "POST", path: "/sms/panel/topup", auth: OWNER_UP, handler: async (c) => startPanelTopup(tid(c.tenantId), c.session!.userId, parse(topupBody, await c.body()).packageId) },
  { method: "GET", path: "/sms/panel/orders", auth: OWNER_UP, handler: async (c) => panel.orders(tid(c.tenantId)) },
  { method: "GET", path: "/sms/number", auth: OWNER_UP, handler: async (c) => num.current(tid(c.tenantId)) },
  { method: "POST", path: "/sms/number", auth: OWNER_UP, handler: async (c) => num.request(tid(c.tenantId), parse(numberBody, await c.body()).digits) },
  { method: "POST", path: "/sms/number/:id/pay", auth: OWNER_UP, handler: async (c) => startNumberPayment(tid(c.tenantId), c.session!.userId, c.params.id, parse(chooseBody, await c.body()).number) },
  { method: "GET", path: "/sms/number-form", auth: OWNER_UP, handler: async () => num.formFile() },
  { method: "POST", path: "/sms/number/:id/docs", auth: OWNER_UP, maxBody: 3_000_000, handler: async (c) => num.addDoc(tid(c.tenantId), c.params.id, parse(fileBody, await c.body())) },
  { method: "POST", path: "/sms/number/:id/submit", auth: OWNER_UP, handler: async (c) => num.submitDocs(tid(c.tenantId), c.params.id) },

  // Platform support.
  { method: "GET", path: "/admin/sms/lines", auth: ADMIN, module: false, handler: async () => lineSettings() },
  { method: "PUT", path: "/admin/sms/lines", auth: ADMIN, module: false, handler: async (c) => { const r = await saveLineSettings(parse(lineSettingsBody, await c.body())); await audit(c.session, "sms.lines", "PlatformSetting", "sms.lines", r); return r; } },
  { method: "GET", path: "/admin/sms/review", auth: ADMIN, module: false, handler: async () => svc.reviewQueue() },
  { method: "POST", path: "/admin/sms/review", auth: ADMIN, module: false, handler: async (c) => { const b = parse(reviewBody, await c.body()); await svc.review(b.id, b.approve, b.expected, b.note); await audit(c.session, "sms.review", "SmsScenario", b.id, { approve: b.approve, text: b.expected }); } },
  { method: "GET", path: "/admin/sms/panels", auth: ADMIN, module: false, handler: async () => panel.list() },
  { method: "POST", path: "/admin/sms/panels/:tenantId", auth: ADMIN, module: false, handler: async (c) => { const b = parse(panelDecision, await c.body()); await panel.decide(c.params.tenantId, b); await audit(c.session, "sms.panel", "SmsAccount", c.params.tenantId, { action: b.action }); } },
  { method: "POST", path: "/admin/sms/panel-orders/:id/transferred", auth: ADMIN, module: false, handler: async (c) => { await panel.transferred(c.params.id); await audit(c.session, "sms.panelTransfer", "SmsPanelOrder", c.params.id); } },
  { method: "GET", path: "/admin/sms/numbers", auth: ADMIN, module: false, handler: async () => num.adminList() },
  { method: "POST", path: "/admin/sms/numbers/:id/offers", auth: ADMIN, module: false, handler: async (c) => { const b = parse(offersBody, await c.body()); await num.offer(c.params.id, b.offers); await audit(c.session, "sms.numberOffer", "SmsNumberRequest", c.params.id, b); } },
  { method: "POST", path: "/admin/sms/numbers/:id/status", auth: ADMIN, module: false, handler: async (c) => { const b = parse(numberStatus, await c.body()); await num.setStatus(c.params.id, b.status, b.note); await audit(c.session, "sms.numberStatus", "SmsNumberRequest", c.params.id, b); } },
  { method: "GET", path: "/admin/sms/number-docs/:id", auth: ADMIN, module: false, handler: async (c) => num.docFile(c.params.id) },
  { method: "PUT", path: "/admin/sms/number-form", auth: ADMIN, module: false, maxBody: 3_000_000, handler: async (c) => { await num.saveForm(parse(fileBody, await c.body())); await audit(c.session, "sms.numberForm", "PlatformSetting", "sms.numberForm"); } },
  { method: "GET", path: "/admin/sms/number-form", auth: ADMIN, module: false, handler: async () => num.formFile() },

  // Called by a scheduler (e.g. every 10 minutes); idempotent. Public + secret, so it opts out of the tenant guard.
  { method: "POST", path: "/sms/cron/run", auth: "public", module: false, handler: async (c) => { cronAuth(c.req); return svc.runDue(); } },

  // Platform admin: pricing, packages, manual credit adjustments.
  { method: "GET", path: "/admin/sms/pricing", auth: ADMIN, module: false, handler: async () => ({ pricing: await svc.getPricing(), packages: await svc.listPackages(true) }) },
  { method: "PUT", path: "/admin/sms/pricing", auth: ADMIN, module: false, handler: async (c) => { const r = await svc.setPricing(parse(pricingBody, await c.body())); await audit(c.session, "sms.pricing", "PlatformSetting", "sms.pricing", r); return r; } },
  { method: "POST", path: "/admin/sms/packages", auth: ADMIN, module: false, handler: async (c) => svc.createPackage(parse(packageBody, await c.body())) },
  { method: "PATCH", path: "/admin/sms/packages/:id", auth: ADMIN, module: false, handler: async (c) => svc.updatePackage(c.params.id, parse(packagePatch, await c.body())) },
  { method: "POST", path: "/admin/sms/adjust", auth: ADMIN, module: false, handler: async (c) => {
      const b = parse(adjustBody, await c.body());
      const r = await svc.adjust(b.tenantId, b.delta, b.note);
      await audit(c.session, "sms.adjust", "SmsAccount", b.tenantId, { tenantId: b.tenantId, delta: b.delta, note: b.note });
      return r;
    } },
];
