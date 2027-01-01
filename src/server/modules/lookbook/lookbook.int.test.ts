// Integration (seeded DB): gallery, booking with a look or a photo, extra price/time, privacy, isolation.
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../db";
import { env } from "../../env";
import { dispatch } from "../../http/router";
import { resetRateLimits } from "../../http/ratelimit";
import { routeTable } from "../../routes";
import { signSession } from "../../platform/auth/session";
import { addDays, tehranNow, weekdayOf } from "../calendar/availability";

type Who = { role: "OWNER" | "STAFF"; tenantId: string };
const raw = async (who: Who | null, method: string, path: string, body?: unknown) => {
  const cookie: Record<string, string> = who ? { cookie: `exir_session=${await signSession({ userId: "u-" + who.role, name: "t", ...who })}` } : {};
  return dispatch(new Request(`http://localhost/api/v1${path}`, { method, headers: { "content-type": "application/json", ...cookie }, body: body ? JSON.stringify(body) : undefined }), path.split("?")[0].split("/").filter(Boolean), routeTable);
};
const call = async (who: Who | null, method: string, path: string, body?: unknown) => { const r = await raw(who, method, path, body); return { status: r.status, body: await r.json() }; };

const PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString("base64")}`;
let D = addDays(tehranNow().date, 4); while (weekdayOf(D) === 6) D = addDays(D, 1);
const T: Record<string, string> = {};
let A: Who, B: Who, staff: string, svc: string, style: string, slug: string, cust: string;

beforeAll(async () => {
  const stamp = Date.now();
  for (const k of ["a", "b"]) {
    const t = await prisma.tenant.create({ data: { name: `look-${k}`, slug: `look-${k}-${stamp}`, subscription: { create: { planId: (await prisma.plan.findUniqueOrThrow({ where: { code: "artist" } })).id, status: "ACTIVE" } } } });
    T[k] = t.id; if (k === "a") slug = t.slug;
  }
  A = { role: "OWNER", tenantId: T.a }; B = { role: "OWNER", tenantId: T.b };
  for (const who of [A, B]) for (const m of ["services", "staff", "customers", "calendar", "lookbook"]) await call(who, "POST", `/tenant/modules/${m}/install`, {});
  staff = (await call(A, "POST", "/staff", { name: "مریم" })).body.data.id;
  svc = (await call(A, "POST", "/services", { category: "ناخن", name: "کاشت", price: 900_000, durationMin: 60, staffIds: [staff] })).body.data.id;
  cust = (await call(A, "POST", "/customers", { name: "سارا", phone: "09135550001" })).body.data.id;
});
beforeEach(() => resetRateLimits());
afterAll(async () => { await prisma.$disconnect(); });

const online = (o: Record<string, unknown>) => call(null, "POST", `/public/salons/${slug}/appointments`, { serviceId: svc, date: D, name: "مشتری آنلاین", phone: "09135550002", ...o });
const apptOf = (id: string) => prisma.appointment.findUniqueOrThrow({ where: { id } });

describe("lookbook", () => {
  it("keeps a gallery per salon", async () => {
    const media = (await call(A, "POST", "/media", { dataUrl: PNG })).body.data.id;
    expect((await call(B, "POST", "/lookbook/styles", { serviceId: svc, title: "دزدی", mediaId: media })).status).toBe(400);
    style = (await call(A, "POST", "/lookbook/styles", { serviceId: svc, title: "فرنچ", mediaId: media, priceDelta: 200_000, durationDelta: 30 })).body.data.id;
    expect((await call(A, "GET", "/lookbook/styles")).body.data).toHaveLength(1);
    expect((await call(B, "GET", "/lookbook/styles")).body.data).toHaveLength(0);
    expect((await call(null, "GET", `/public/salons/${slug}/styles`)).body.data).toMatchObject({ enabled: true, styles: [{ title: "فرنچ" }] });
  });

  it("adds the look's price and time to a booking", async () => {
    const r = await online({ startMin: 600, styleId: style });
    expect(r.status).toBe(200);
    expect(await apptOf(r.body.data.id)).toMatchObject({ price: 1_100_000, durationMin: 90 });
    // The extra half hour is really blocked.
    expect((await call(A, "POST", "/calendar/appointments", { customerId: cust, staffId: staff, serviceId: svc, date: D, startMin: 660 })).status).toBe(409);
    const booked = (await call(A, "GET", `/lookbook/appointments?ids=${r.body.data.id}`)).body.data;
    expect(booked[0]).toMatchObject({ title: "فرنچ", extra: 200_000, photoUrl: null });
    expect((await call(B, "GET", `/lookbook/appointments?ids=${r.body.data.id}`)).body.data).toHaveLength(0);
  });

  it("takes a customer's photo only with a phone code, keeps it private, and lets the salon price it", async () => {
    const phone = "09135550003";
    expect((await online({ startMin: 840, phone, photo: PNG })).status).toBe(400);
    expect((await online({ startMin: 840, phone, photo: PNG, code: "000000" })).status).toBe(401);
    await call(null, "POST", `/public/salons/${slug}/book-code`, { phone });
    // The code only reaches the phone, so the test plants a known one.
    const key = `book:${T.a}:${phone}`;
    await prisma.otpCode.updateMany({ where: { phone: key, consumedAt: null }, data: { codeHash: createHmac("sha256", env().AUTH_SECRET).update(`otp:${key}:123456`).digest("hex") } });
    await call(A, "PUT", "/calendar/settings", { autoConfirm: true });
    const r = await online({ startMin: 840, phone, photo: PNG, code: "123456", link: "https://pin.it/abc" });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe("PENDING"); // an unpriced look never confirms itself
    const id = r.body.data.id as string;
    const [b] = (await call(A, "GET", `/lookbook/appointments?ids=${id}`)).body.data;
    const path = (b.photoUrl as string).replace(/^.*\/api\/v1/, "");
    expect((await raw(A, "GET", path)).status).toBe(200);
    expect((await raw(B, "GET", path)).status).toBe(404);
    expect((await raw(null, "GET", path)).status).toBe(401);
    expect((await call(B, "PUT", `/lookbook/appointments/${id}/price`, { extra: 1 })).status).toBe(404);
    await call(A, "PUT", `/lookbook/appointments/${id}/price`, { extra: 350_000 });
    await call(A, "PUT", `/lookbook/appointments/${id}/price`, { extra: 100_000 });
    expect((await apptOf(id)).price).toBe(1_000_000);
  });

  it("refuses a look from a salon without the module, and unsafe links", async () => {
    expect((await online({ startMin: 960, link: "javascript:alert(1)" })).status).toBe(422);
    expect((await call(A, "POST", "/tenant/modules/lookbook/uninstall", {})).status).toBe(200);
    const r = await online({ startMin: 960, styleId: style });
    expect(r.status).toBe(400);
  });
});
