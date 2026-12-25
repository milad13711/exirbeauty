// Integration (seeded DB): self-serve sign-up on the free plan. SMS is faked.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db";
import { compile, dispatch } from "../http/router";
import { resetRateLimits } from "../http/ratelimit";
import { platformRoutes } from "./routes";
import { setSmsGateway } from "./sms";
import { getTenantEntitlements } from "./modules/service";

const table = compile(platformRoutes);
const call = async (method: string, path: string, body?: unknown) => {
  const r = await dispatch(new Request(`http://localhost/api/v1${path}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), path.split("/").filter(Boolean), table);
  const text = await r.text();
  return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null };
};

const PHONE = "09120000071";
let sent: { to: string; text: string }[] = [];
const lastCode = () => /(\d{6})/.exec(sent.at(-1)!.text)![1];
const cleanup = async () => {
  const u = await prisma.user.findUnique({ where: { phone: PHONE } });
  await prisma.otpCode.deleteMany({ where: { phone: PHONE } });
  if (u?.tenantId) {
    await prisma.staff.deleteMany({ where: { tenantId: u.tenantId } });
    await prisma.user.deleteMany({ where: { tenantId: u.tenantId } });
    await prisma.tenant.delete({ where: { id: u.tenantId } });
  }
};

beforeAll(async () => { await cleanup(); setSmsGateway({ send: async (to, text) => { sent.push({ to, text }); } }); });
afterAll(async () => { setSmsGateway(null); await cleanup(); });
beforeEach(() => { sent = []; resetRateLimits(); });

describe("self-serve sign-up", () => {
  it("refuses a wrong code and creates nothing", async () => {
    expect((await call("POST", "/auth/signup/request", { phone: PHONE })).status).toBe(200);
    const r = await call("POST", "/auth/signup", { phone: PHONE, code: lastCode() === "111111" ? "222222" : "111111", ownerName: "سارا", salonName: "سالن تست" });
    expect(r.status).toBe(401);
    expect(await prisma.user.count({ where: { phone: PHONE } })).toBe(0);
  });

  it("creates the salon on the free plan with the owner as first specialist and no preset services", async () => {
    await prisma.otpCode.deleteMany({ where: { phone: PHONE } });
    await call("POST", "/auth/signup/request", { phone: PHONE });
    const r = await call("POST", "/auth/signup", { phone: PHONE, code: lastCode(), ownerName: "سارا احمدی", salonName: "سالن تست", city: "تهران" });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ role: "OWNER", name: "سارا احمدی" });
    expect(r.headers.get("set-cookie")).toMatch(/exir_session=.+HttpOnly/);
    const tenantId = r.body.data.tenantId as string;
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, include: { subscription: { include: { plan: true } } } });
    expect(t.subscription?.plan.code).toBe("free");
    expect(t.subscription?.plan.priceMonthly).toBe(0);
    expect(t.subscription?.expiresAt).toBeNull();
    expect(await prisma.service.count({ where: { tenantId } })).toBe(0);
    expect(await prisma.staff.count({ where: { tenantId } })).toBe(1);
    const ent = await getTenantEntitlements(tenantId);
    for (const id of ["calendar", "customers", "services", "staff"]) expect(ent.modules.find((m) => m.id === id)?.active, id).toBe(true);
    expect(ent.modules.find((m) => m.id === "cashier")?.active).toBe(false); // the cashier starts at the artist plan
  });

  it("an existing phone is sent to login instead (no SMS)", async () => {
    const r = await call("POST", "/auth/signup/request", { phone: PHONE });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("PHONE_TAKEN");
    expect(sent).toHaveLength(0);
  });
});
