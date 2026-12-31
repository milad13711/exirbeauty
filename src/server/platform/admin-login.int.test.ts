// Integration: platform admin sign-in needs email + password + phone code, and first-time password setup.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../db";
import { dispatch } from "../http/router";
import { routeTable } from "../routes";
import * as sms from "./sms";

const stamp = Date.now(), email = `adm-${stamp}@test.local`, phone = `0919${String(stamp).slice(-7)}`;
const texts: string[] = [];
const lastCode = () => texts.at(-1)!.match(/\d{6}/)![0];
let ip = 0;
const post = async (path: string, body: unknown) => {
  const r = await dispatch(new Request(`http://localhost/api/v1${path}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++ip}` }, body: JSON.stringify(body) }), path.split("/").filter(Boolean), routeTable);
  return { status: r.status, cookie: r.headers.get("set-cookie"), body: await r.json() };
};
const clearCooldown = () => prisma.otpCode.deleteMany({ where: { phone: { in: [phone, `admin:${phone}`] } } });
let id = "";

beforeAll(async () => {
  vi.spyOn(sms, "smsGateway").mockReturnValue({ send: async (_to: string, text: string) => { texts.push(text); } } as unknown as ReturnType<typeof sms.smsGateway>);
  id = (await prisma.user.create({ data: { email, phone, name: "مدیر آزمون", role: "SUPER_ADMIN" } })).id;
});
afterAll(async () => {
  vi.restoreAllMocks();
  await clearCooldown();
  await prisma.auditLog.deleteMany({ where: { entity: "User", entityId: id } });
  await prisma.user.deleteMany({ where: { id } });
});

describe("admin sign-in", () => {
  it("sets the password once, only with the phone code", async () => {
    expect((await post("/auth/admin/setup", { email })).status).toBe(200);
    expect((await post("/auth/admin/setup", { email, code: "000000", password: "long-enough-pw" })).status).toBe(401);
    expect((await post("/auth/admin/setup", { email, code: lastCode(), password: "long-enough-pw" })).status).toBe(200);
    await clearCooldown();
    const before = texts.length;
    expect((await post("/auth/admin/setup", { email })).status).toBe(200);
    expect(texts.length).toBe(before); // already has a password: nothing sent
  });
  it("gives no session for the password alone", async () => {
    await clearCooldown();
    const r = await post("/auth/login", { email, password: "long-enough-pw" });
    expect(r.body.data.step).toBe("code");
    expect(r.cookie).toBeNull();
    expect((await post("/auth/login", { email, password: "long-enough-pw", code: "000000" })).status).toBe(401);
    const ok = await post("/auth/login", { email, password: "long-enough-pw", code: lastCode() });
    expect(ok.status).toBe(200);
    expect(ok.cookie).toContain("exir_session=");
  });
  it("cannot be opened by phone code alone", async () => {
    await clearCooldown();
    const before = texts.length;
    expect((await post("/auth/otp/request", { phone })).status).toBe(200);
    expect(texts.length).toBe(before);
  });
});
