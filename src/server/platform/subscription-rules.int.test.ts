// Integration: needs the seeded database. A lapsed subscription falls back to free; add-ons are never granted unpaid.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db";
import { compile, dispatch } from "../http/router";
import { allRoutes } from "../routes";
import { signSession } from "./auth/session";
import { planLimits } from "./limits";
import { getTenantEntitlements } from "./modules/service";
import { tenantProfile } from "./tenants";

const table = compile(allRoutes());
let tenantId: string;

beforeAll(async () => {
  const plan = await prisma.plan.findUniqueOrThrow({ where: { code: "salon" } });
  tenantId = (await prisma.tenant.create({ data: { name: "lapse", slug: `lapse-${Date.now()}`, subscription: { create: { planId: plan.id, status: "ACTIVE", expiresAt: new Date(Date.now() - 60_000) } } } })).id;
});
afterAll(async () => { await prisma.tenant.deleteMany({ where: { id: tenantId } }); });

const addon = async (role: "OWNER" | "SUPER_ADMIN") => {
  const user = await prisma.user.findFirstOrThrow({ where: { role: "SUPER_ADMIN" } });
  const cookie = `exir_session=${await signSession({ userId: user.id, name: "t", role, tenantId: role === "OWNER" ? tenantId : null })}`;
  const path = "/tenant/modules/cashier/addon";
  return dispatch(new Request(`http://localhost/api/v1${path}`, { method: "POST", body: "{}", headers: { cookie, "x-tenant-id": tenantId } }), path.split("/").filter(Boolean), table);
};

describe("a lapsed paid subscription", () => {
  it("keeps the free modules and limits, and drops the paid ones", async () => {
    const e = await getTenantEntitlements(tenantId);
    expect(e.subscriptionActive).toBe(true);
    expect(e.plan?.code).toBe("free");
    expect(e.modules.find((m) => m.id === "calendar")?.active).toBe(true);
    expect(e.modules.find((m) => m.id === "cashier")?.active).toBe(false);
    expect(await planLimits(tenantId)).toMatchObject({ staff: 1, directBooking: false });
  });

  it("is still reported as expired on the salon profile", async () => {
    expect((await tenantProfile(tenantId)).subscription).toMatchObject({ planCode: "salon", status: "EXPIRED" });
  });

  it("stays blocked when it was canceled rather than expired", async () => {
    await prisma.subscription.update({ where: { tenantId }, data: { status: "CANCELED" } });
    expect((await getTenantEntitlements(tenantId)).subscriptionActive).toBe(false);
  });
});

describe("POST /tenant/modules/:id/addon", () => {
  it("refuses a salon owner, so nothing is granted without payment", async () => {
    expect((await addon("OWNER")).status).toBe(403);
    expect(await prisma.tenantModule.count({ where: { tenantId, moduleId: "cashier" } })).toBe(0);
  });

  it("still lets an admin grant it", async () => {
    await prisma.subscription.update({ where: { tenantId }, data: { status: "ACTIVE" } });
    expect((await addon("SUPER_ADMIN")).status).toBe(200);
    expect((await getTenantEntitlements(tenantId)).modules.find((m) => m.id === "cashier")?.active).toBe(true);
  });
});
