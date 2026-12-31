// Integration: the SMS provider account is super-admin only, verified before saving, and never returned.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../db";
import { dispatch } from "../../http/router";
import { routeTable } from "../../routes";
import { signSession } from "../auth/session";
import { setSmsGateway } from ".";
import { smsConfig } from "./config";

const phone = `0915${String(Date.now()).slice(-7)}`;
let id = "", fail = false;
let before: { value: unknown } | null = null;

const call = async (role: "SUPER_ADMIN" | "ADMIN", method: string, body?: unknown) => {
  const cookie = `exir_session=${await signSession({ userId: id, role, tenantId: null, name: "t" })}`;
  const r = await dispatch(new Request("http://localhost/api/v1/admin/sms-provider", { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined }), ["admin", "sms-provider"], routeTable);
  return { status: r.status, text: await r.text() };
};
const body = { apiKey: "test-key-1234567890", sender: "۱۰۰۰۰۰۰۰" };

beforeAll(async () => {
  before = await prisma.platformSetting.findUnique({ where: { key: "sms.provider" } });
  id = (await prisma.user.create({ data: { phone, name: "مدیر پیامک", role: "SUPER_ADMIN" } })).id;
  setSmsGateway({ send: async () => { if (fail) throw new Error("rejected"); } });
});
afterAll(async () => {
  setSmsGateway(null);
  await prisma.platformSetting.deleteMany({ where: { key: "sms.provider" } });
  if (before) await prisma.platformSetting.create({ data: { key: "sms.provider", value: before.value as object } });
  await prisma.auditLog.deleteMany({ where: { actorId: id } });
  await prisma.user.delete({ where: { id } });
});

describe("sms provider settings", () => {
  it("keeps the old account when the test message fails", async () => {
    await prisma.platformSetting.deleteMany({ where: { key: "sms.provider" } });
    fail = true;
    expect((await call("SUPER_ADMIN", "PUT", body)).status).toBe(400);
    expect(await prisma.platformSetting.count({ where: { key: "sms.provider" } })).toBe(0);
    fail = false;
  });
  it("saves the key encrypted and never returns it", async () => {
    expect((await call("SUPER_ADMIN", "PUT", body)).status).toBe(200);
    expect(await smsConfig()).toEqual({ apiKey: body.apiKey, sender: "10000000" });
    const row = await prisma.platformSetting.findUniqueOrThrow({ where: { key: "sms.provider" } });
    expect(JSON.stringify(row.value)).not.toContain(body.apiKey);
    const seen = await call("SUPER_ADMIN", "GET");
    expect(seen.text).toContain("panel");
    expect(seen.text).not.toContain(body.apiKey);
  });
  it("is closed to other admins", async () => {
    // the session role is re-read from the database, so demote the user to check
    await prisma.user.update({ where: { id }, data: { role: "ADMIN" } });
    expect((await call("ADMIN", "GET")).status).toBe(403);
  });
});
