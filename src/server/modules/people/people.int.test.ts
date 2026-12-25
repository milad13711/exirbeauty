import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../db";
import { dispatch } from "../../http/router";
import { routeTable } from "../../routes";
import { signSession } from "../../platform/auth/session";
import { jalaliToYmd, ymdToJalali } from "@/lib/jalali";
import { formatOccasion } from "@/lib/occasions";
import { tehranNow } from "../calendar/availability";
import { runDue } from "./service";

type Who = { role: "OWNER" | "STAFF" | "SUPER_ADMIN"; tenantId: string | null };
const call = async (who: Who | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const cookie: Record<string, string> = who ? { cookie: `exir_session=${await signSession({ userId: "u-" + who.role, name: "t", ...who })}` } : {};
  const r = await dispatch(new Request(`http://localhost/api/v1${path}`, { method, headers: { "content-type": "application/json", ...cookie, ...headers }, body: body ? JSON.stringify(body) : undefined }), path.split("?")[0].split("/").filter(Boolean), routeTable);
  return { status: r.status, body: await r.json() };
};

const T: Record<string, string> = {};
let A: Who, B: Who, ME: Who, OTHER: Who, staffId: string;
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ";
const today = tehranNow().date;

beforeAll(async () => {
  const stamp = Date.now();
  for (const [k, plan] of [["a", "team"], ["b", "team"], ["art", "artist"]] as const) {
    T[k] = (await prisma.tenant.create({ data: { name: `ppl-${k}`, slug: `ppl-${k}-${stamp}`, subscription: { create: { planId: (await prisma.plan.findUniqueOrThrow({ where: { code: plan } })).id, status: "ACTIVE" } } } })).id;
  }
  A = { role: "OWNER", tenantId: T.a }; B = { role: "OWNER", tenantId: T.b };
  ME = { role: "STAFF", tenantId: T.a }; OTHER = { role: "STAFF", tenantId: T.b };
  for (const w of [A, B]) for (const m of ["sms", "people"]) expect((await call(w, "POST", `/tenant/modules/${m}/install`, {})).status).toBe(200);
  staffId = (await call(A, "POST", "/staff", { name: "نگار", commissionPct: 30, phone: "09121112233" })).body.data.id;
  // the signed-in STAFF session ("u-STAFF") is this person's login
  await prisma.user.upsert({ where: { id: "u-STAFF" }, create: { id: "u-STAFF", name: "نگار", role: "STAFF", tenantId: T.a, phone: `0913${String(stamp).slice(-7)}` }, update: { tenantId: T.a } });
  await prisma.staff.update({ where: { id: staffId }, data: { userId: "u-STAFF" } });
});
afterAll(async () => {
  const tenants = [T.a, T.b, T.art].filter(Boolean);
  await prisma.staff.deleteMany({ where: { tenantId: { in: tenants } } });
  await prisma.user.deleteMany({ where: { id: "u-STAFF" } });
  await prisma.customer.deleteMany({ where: { tenantId: { in: tenants } } });
  for (const m of [prisma.staffProfile, prisma.staffDocument, prisma.staffContract, prisma.occasion, prisma.peopleConfig, prisma.smsMessage, prisma.smsTx, prisma.smsAccount] as { deleteMany: (a: object) => Promise<unknown> }[]) await m.deleteMany({ where: { tenantId: { in: tenants } } });
  await prisma.auditLog.deleteMany({ where: { action: { startsWith: "people." } } });
  await prisma.tenant.deleteMany({ where: { id: { in: tenants } } });
});

describe("people module", () => {
  it("is not offered to a one-person plan", async () => {
    expect((await call({ role: "OWNER", tenantId: T.art }, "POST", "/tenant/modules/people/install", {})).status).toBeGreaterThanOrEqual(400);
  });

  it("keeps a staff file private to the manager and the person", async () => {
    const birth = jalaliToYmd(1375, ymdToJalali(today).jm, ymdToJalali(today).jd);
    expect((await call(A, "PUT", `/people/staff/${staffId}`, { birthDate: birth, instagram: "@negar.nails", nationalId: "0012345678" })).body.data.profile.instagram).toBe("negar.nails");
    const doc = (await call(A, "POST", `/people/staff/${staffId}/documents`, { kind: "NATIONAL_CARD", dataUrl: PNG })).body.data.id;
    expect((await call(ME, "GET", `/people/documents/${doc}`)).status).toBe(200);
    expect((await call(B, "GET", `/people/documents/${doc}`)).status).toBe(404);
    expect((await call(OTHER, "GET", `/people/staff/${staffId}`)).status).toBe(404);
    expect((await call(null, "GET", `/people/documents/${doc}`)).status).toBe(401);
    expect((await call(ME, "PUT", `/people/staff/${staffId}`, {})).status).toBe(403);
  });

  it("lets only the person sign, once, and then locks the contract", async () => {
    const id = (await call(A, "POST", `/people/staff/${staffId}/contracts`, { title: "همکاری", body: "متن قرارداد همکاری برای یک سال کامل است." })).body.data.id;
    const hash = (await call(ME, "GET", "/people/me")).body.data.contracts[0].hash;
    const sig = { name: "نگار احمدی", signature: PNG, hash, agree: true };
    expect((await call(A, "POST", `/people/contracts/${id}/sign`, sig)).body.error.code).toBe("NOT_SIGNER");
    expect((await call(ME, "POST", `/people/contracts/${id}/sign`, { ...sig, hash: "0".repeat(64) })).body.error.code).toBe("STALE_CONTRACT");
    expect((await call(ME, "POST", `/people/contracts/${id}/sign`, sig)).status).toBe(200);
    expect((await call(ME, "POST", `/people/contracts/${id}/sign`, sig)).body.error.code).toBe("ALREADY_SIGNED");
    expect((await call(A, "DELETE", `/people/contracts/${id}`)).status).toBe(409);
  });

  it("shows birthdays and occasions on the day and sends each message once", async () => {
    const { jm, jd } = ymdToJalali(today);
    await call(A, "POST", "/customers", { name: "سارا", phone: "09121110009", birthDate: jalaliToYmd(1370, jm, jd), occasions: [formatOccasion({ title: "سالگرد ازدواج", jm, jd })] });
    expect((await call(A, "POST", "/people/occasions", { title: "روز سالن", jm, jd, color: "#2f8a63", smsStaff: true })).status).toBe(200);
    const ev = (await call(A, "GET", `/people/events?from=${today}&to=${today}`)).body.data;
    expect(ev.map((e: { kind: string }) => e.kind).sort()).toEqual(["anniversary", "customer", "occasion", "staff"]);
    await call(A, "PUT", "/people/config", { birthdayStaff: true, birthdayOwner: false });
    await prisma.smsAccount.upsert({ where: { tenantId: T.a }, create: { tenantId: T.a, balance: 100_000 }, update: { balance: 100_000 } });
    const at = { date: today, minute: 600 };
    await runDue({ date: today, minute: 60 });
    expect(await prisma.smsMessage.count({ where: { tenantId: T.a } })).toBe(0); // not at night
    await runDue(at);
    await runDue(at);
    expect(await prisma.smsMessage.count({ where: { tenantId: T.a, kind: "OCCASION", status: "SENT" } })).toBe(2); // birthday + occasion, once each
  });
});
