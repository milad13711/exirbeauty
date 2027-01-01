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

const as = async (method: string, path: string, body?: unknown) => {
  const owner = await prisma.user.findFirstOrThrow({ where: { tenantId, role: "OWNER" } });
  const cookie = `exir_session=${await signSession({ userId: owner.id, name: "t", role: "OWNER", tenantId })}`;
  const res = await dispatch(new Request(`http://localhost/api/v1${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { cookie } }), path.split("/").filter(Boolean), table);
  return { status: res.status, body: await res.json().catch(() => null) };
};

describe("a lapsed paid subscription", () => {
  it("is not moved to the free plan: everything waits for the owner to decide", async () => {
    const e = await getTenantEntitlements(tenantId);
    expect(e.subscriptionActive).toBe(false);
    expect(e.plan?.code).toBe("salon");
    expect(e.modules.some((m) => m.active)).toBe(false);
    expect(await planLimits(tenantId)).toMatchObject({ staff: 1, directBooking: false });
    expect((await tenantProfile(tenantId)).subscription).toMatchObject({ planCode: "salon", status: "EXPIRED" });
  });

  it("closes the panel but leaves paying, support and the summary open", async () => {
    await prisma.user.createMany({ data: [
      { tenantId, role: "OWNER", name: "o", phone: `0939${Date.now() % 10_000_000}` },
      { tenantId, role: "STAFF", name: "s", phone: `0938${Date.now() % 10_000_000}` },
    ] });
    expect((await as("GET", "/tenant/users")).body.error.code).toBe("SUBSCRIPTION_EXPIRED");
    expect((await as("GET", "/tenant/payments")).status).toBe(200);
    expect((await as("GET", "/support/tickets")).status).toBe(200);
    const summary = await as("GET", "/tenant/subscription/lapse");
    expect(summary.body.data).toMatchObject({ planCode: "salon", staffLogins: 1, losesOnlineBooking: true });
    expect(summary.body.data.losesModules.length).toBeGreaterThan(3);
  });

  it("switches to free only when the owner chooses it, and turns other logins off", async () => {
    expect((await as("POST", "/tenant/subscription/free")).status).toBe(200);
    const e = await getTenantEntitlements(tenantId);
    expect(e.plan?.code).toBe("free");
    expect(e.modules.find((m) => m.id === "calendar")?.active).toBe(true);
    expect(e.modules.find((m) => m.id === "cashier")?.active).toBe(false);
    expect(await prisma.subscription.findUnique({ where: { tenantId }, select: { expiresAt: true } })).toEqual({ expiresAt: null });
    expect(await prisma.user.count({ where: { tenantId, role: "STAFF", active: true } })).toBe(0);
    expect((await as("POST", "/tenant/subscription/free")).body.error.code).toBe("NOT_EXPIRED");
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
