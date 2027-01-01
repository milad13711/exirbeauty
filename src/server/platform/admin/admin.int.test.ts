// Integration: the platform admin's control over salons, plans, announcements, support and reports.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../db";
import { dispatch } from "../../http/router";
import { routeTable } from "../../routes";
import { signSession } from "../auth/session";
import { setSmsGateway } from "../sms";

type Who = { userId: string; role: "OWNER" | "STAFF" | "ADMIN" | "SUPER_ADMIN"; tenantId: string | null };
const call = async (who: Who | null, method: string, path: string, body?: unknown) => {
  const cookie: Record<string, string> = who ? { cookie: `exir_session=${await signSession({ name: "تست", ...who })}` } : {};
  const url = new URL(`http://localhost/api/v1${path}`);
  const r = await dispatch(new Request(url, { method, headers: { "content-type": "application/json", ...cookie }, body: body ? JSON.stringify(body) : undefined }), url.pathname.replace("/api/v1/", "").split("/"), routeTable);
  return { status: r.status, body: await r.json() };
};

const stamp = Date.now(), tail = String(stamp).slice(-7);
const T: Record<string, string> = {}, U: Record<string, string> = {};
let price = 0;
const sup = (): Who => ({ userId: U.sup, role: "SUPER_ADMIN", tenantId: null });
const adm = (): Who => ({ userId: U.adm, role: "ADMIN", tenantId: null });
const owner = (): Who => ({ userId: U.owner, role: "OWNER", tenantId: T.a });

beforeAll(async () => {
  const free = await prisma.plan.findUniqueOrThrow({ where: { code: "free" } });
  price = (await prisma.plan.findUniqueOrThrow({ where: { code: "team" } })).priceMonthly;
  for (const k of ["a", "b"]) T[k] = (await prisma.tenant.create({ data: { name: `adm-${k}`, slug: `adm-${k}-${stamp}`, subscription: { create: { planId: free.id, status: "ACTIVE" } } } })).id;
  U.sup = (await prisma.user.create({ data: { name: "ارشد", role: "SUPER_ADMIN", email: `sup-${stamp}@test.local`, phone: `0931${tail}` } })).id;
  U.adm = (await prisma.user.create({ data: { name: "مدیر", role: "ADMIN", email: `adm-${stamp}@test.local`, phone: `0932${tail}` } })).id;
  U.owner = (await prisma.user.create({ data: { name: "مالک", role: "OWNER", tenantId: T.a, phone: `0933${tail}` } })).id;
});
afterAll(async () => {
  setSmsGateway(null);
  await prisma.announcement.deleteMany({ where: { authorName: "تست" } });
  await prisma.notification.deleteMany({ where: { tenantId: { in: Object.values(T) } } });
  await prisma.user.deleteMany({ where: { id: { in: Object.values(U) } } });
  await prisma.tenant.deleteMany({ where: { id: { in: Object.values(T) } } });
});

describe("admin console", () => {
  it("is closed to salons and visitors", async () => {
    for (const p of ["/admin/overview", "/admin/tenants", `/admin/tenants/${T.a}`, "/admin/reports", "/admin/payments", "/admin/plans", "/admin/tickets", "/admin/announcements", "/admin/audit"]) {
      expect((await call(owner(), "GET", p)).status, p).toBe(403);
      expect((await call(null, "GET", p)).status, p).toBe(401);
    }
  });

  it("serves every screen to an admin", async () => {
    for (const p of ["/admin/overview", "/admin/tenants", `/admin/tenants/${T.a}`, "/admin/reports?months=3", "/admin/payments", "/admin/payments?status=PAID", "/admin/plans", "/admin/tickets", "/admin/announcements", "/admin/audit"]) {
      const r = await call(adm(), "GET", p);
      expect(r.status, `${p} ${JSON.stringify(r.body).slice(0, 200)}`).toBe(200);
    }
    const list = (await call(adm(), "GET", "/admin/tenants")).body.data;
    expect(list.find((t: { id: string }) => t.id === T.a)).toMatchObject({ state: "FREE", owner: { name: "مالک" } });
  });

  it("sets a subscription with an end date, and clears it again", async () => {
    const until = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
    expect((await call(adm(), "PUT", `/admin/tenants/${T.a}/subscription`, { planCode: "team", status: "ACTIVE", expiresOn: until })).status).toBe(200);
    let d = (await call(adm(), "GET", `/admin/tenants/${T.a}`)).body.data;
    expect(d.state).toBe("ACTIVE");
    expect(d.daysLeft).toBeGreaterThan(38);
    expect((await call(adm(), "PUT", `/admin/tenants/${T.a}/subscription`, { planCode: "team", status: "ACTIVE", expiresOn: "2020-01-01" })).status).toBe(400);
    expect((await call(adm(), "PUT", `/admin/tenants/${T.a}/subscription`, { planCode: "salon", status: "ACTIVE", expiresOn: null })).status).toBe(200);
    d = (await call(adm(), "GET", `/admin/tenants/${T.a}`)).body.data;
    expect(d.subscription).toMatchObject({ planCode: "salon", expiresAt: null });
  });

  it("suspends a salon: its screens close, support stays open, and it comes back", async () => {
    expect((await call(owner(), "GET", "/tenant/users")).status).toBe(200);
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.a}`, { suspended: true })).status).toBe(200);
    const blocked = await call(owner(), "GET", "/tenant/users");
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("TENANT_SUSPENDED");
    expect((await call(owner(), "GET", "/customers")).status).toBe(403);
    expect((await call(owner(), "GET", "/tenant")).body.data.suspended).toBe(true);
    expect((await call(owner(), "GET", "/support/tickets")).status).toBe(200);
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.a}`, { suspended: false })).status).toBe(200);
    expect((await call(owner(), "GET", "/customers")).status).toBe(200);
  });

  it("edits a salon's users but never takes another account's number", async () => {
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.a}/users/${U.owner}`, { phone: `0931${tail}` })).status).toBe(409);
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.b}/users/${U.owner}`, { name: "x y" })).status).toBe(404);
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.a}/users/${U.sup}`, { active: false })).status).toBe(404);
    expect((await call(adm(), "PATCH", `/admin/tenants/${T.a}/users/${U.owner}`, { name: "مالک تازه" })).status).toBe(200);
  });

  it("edits a plan and the public catalog follows; the free plan stays free", async () => {
    expect((await call(adm(), "PATCH", "/admin/plans/team", { priceMonthly: 1 })).status).toBe(403);
    expect((await call(sup(), "PATCH", "/admin/plans/free", { priceMonthly: 1000 })).status).toBe(409);
    try {
      expect((await call(sup(), "PATCH", "/admin/plans/team", { priceMonthly: price + 10_000, staff: 4 })).status).toBe(200);
      const pub = (await call(null, "GET", "/platform/plans")).body.data.find((p: { code: string }) => p.code === "team");
      expect(pub.priceMonthly).toBe(price + 10_000);
      expect(pub.limits).toMatchObject({ staff: 4, directBooking: true });
    } finally { await call(sup(), "PATCH", "/admin/plans/team", { priceMonthly: price, staff: 3 }); }
  });

  it("sends an announcement to managers, by text only for a super admin", async () => {
    const sent: string[] = [];
    setSmsGateway({ send: async (to) => { sent.push(to); } });
    const audience = { kind: "salons", ids: [T.a, T.b] };
    expect((await call(adm(), "POST", "/admin/announcements/preview", audience)).body.data).toMatchObject({ salons: 2, withPhone: 1 });
    expect((await call(adm(), "POST", "/admin/announcements", { title: "خبر", body: "متن خبر", audience, sms: true })).status).toBe(400);
    expect((await call(adm(), "POST", "/admin/announcements", { title: "خبر", body: "متن خبر", href: "https://evil.example", audience })).status).toBe(422);
    const r = await call(sup(), "POST", "/admin/announcements", { title: "خبر", body: "متن خبر", href: "/sms", audience, sms: true });
    expect(r.body.data.recipients).toBe(2);
    const mine = (await call(owner(), "GET", "/notifications")).body.data;
    expect(mine.items[0]).toMatchObject({ title: "خبر", href: "/sms" });
    await call(owner(), "POST", "/notifications/read");
    await new Promise((res) => setTimeout(res, 300));
    expect(sent).toEqual([`0933${tail}`]);
    const row = (await call(adm(), "GET", "/admin/announcements")).body.data.find((a: { id: string }) => a.id === r.body.data.id);
    expect(row).toMatchObject({ read: 1, recipients: 2, smsSent: 1 });
  });

  it("carries a support conversation both ways", async () => {
    const t = (await call(owner(), "POST", "/support/tickets", { subject: "مشکل", body: "کار نمی‌کند", urgent: true })).body.data;
    expect((await call(adm(), "GET", "/admin/overview")).body.data.queue.tickets).toBeGreaterThan(0);
    expect((await call(adm(), "POST", `/admin/tickets/${t.id}/messages`, { body: "بررسی شد" })).status).toBe(200);
    const mine = (await call(owner(), "GET", "/support/tickets")).body.data[0];
    expect(mine.status).toBe("ANSWERED");
    expect(mine.messages).toHaveLength(2);
    expect((await call(owner(), "GET", "/notifications")).body.data.items[0].href).toBe(`/support?t=${t.id}`);
    const other = (await call(adm(), "POST", "/admin/tickets", { tenantId: T.b, subject: "خوش آمدید", body: "سلام" })).body.data;
    expect((await call(owner(), "POST", `/support/tickets/${other.id}/messages`, { body: "سلام" })).status).toBe(404);
    expect((await call(adm(), "PATCH", `/admin/tickets/${t.id}`, { status: "CLOSED" })).status).toBe(200);
  });

  it("counts real payments in the reports and keeps notes private", async () => {
    const before = (await call(adm(), "GET", "/admin/reports?months=3")).body.data;
    await prisma.payment.create({ data: { tenantId: T.a, kind: "PLAN", amount: 110_000, vat: 10_000, description: "آزمون", status: "PAID", paidAt: new Date() } });
    const after = (await call(adm(), "GET", "/admin/reports?months=3")).body.data;
    expect(after.monthly.at(-1).subscription - before.monthly.at(-1).subscription).toBe(110_000);
    expect(after.totals.everPaid).toBe(before.totals.everPaid + 1);
    expect((await call(adm(), "POST", `/admin/tenants/${T.a}/notes`, { body: "تماس گرفته شد" })).status).toBe(200);
    expect(JSON.stringify((await call(owner(), "GET", "/tenant")).body)).not.toContain("تماس گرفته شد");
    await prisma.payment.deleteMany({ where: { tenantId: T.a } });
  });
});

describe("team and reminders", () => {
  it("lets only a super admin add a support user, who then has no password yet", async () => {
    const body = { name: "پشتیبان", email: `help-${stamp}@test.local`, phone: `0934${tail}`, role: "ADMIN", supportPlans: ["team"] };
    expect((await call(adm(), "POST", "/admin/team", body)).status).toBe(403);
    expect((await call(sup(), "POST", "/admin/team", body)).status).toBe(200);
    expect((await call(sup(), "POST", "/admin/team", body)).status).toBe(409);
    const m = (await call(sup(), "GET", "/admin/team")).body.data.find((x: { email: string }) => x.email === body.email);
    expect(m).toMatchObject({ role: "ADMIN", hasPassword: false, supportPlans: ["team"] });
    expect(m.passwordHash).toBeUndefined();
    U.help = m.id;
  });

  it("applies a demotion at once and never lets an admin lock themself out", async () => {
    expect((await call(sup(), "PATCH", `/admin/team/${U.help}`, { role: "SUPER_ADMIN" })).status).toBe(200);
    expect((await call({ userId: U.help, role: "SUPER_ADMIN", tenantId: null }, "GET", "/admin/team")).status).toBe(200);
    await call(sup(), "PATCH", `/admin/team/${U.help}`, { role: "ADMIN" });
    // the old cookie still says SUPER_ADMIN
    expect((await call({ userId: U.help, role: "SUPER_ADMIN", tenantId: null }, "GET", "/admin/team")).status).toBe(403);
    expect((await call(sup(), "PATCH", `/admin/team/${U.sup}`, { active: false })).status).toBe(400);
    expect((await call(sup(), "PATCH", `/admin/team/${U.owner}`, { role: "SUPER_ADMIN" })).status).toBe(404);
  });

  it("keeps a reminder tied to the salon's real name and texts its owner once when due", async () => {
    const sent: string[] = [];
    setSmsGateway({ send: async (to) => { sent.push(to); } });
    const r = await call(adm(), "POST", "/admin/reminders", { title: "پیگیری تمدید", dueAt: new Date(Date.now() - 60_000).toISOString(), sms: true, assigneeId: U.help, about: { type: "tenant", id: T.a, label: "ساختگی" } });
    expect(r.status).toBe(200);
    const row = (await call(adm(), "GET", "/admin/reminders")).body.data.find((x: { id: string }) => x.id === r.body.data.id);
    expect(row).toMatchObject({ aboutLabel: "adm-a", href: `/admin/tenants/${T.a}` });
    const { sendDueReminders } = await import("./team");
    await sendDueReminders();
    await sendDueReminders();
    expect(sent.filter((p) => p === `0934${tail}`)).toHaveLength(1);
    expect((await call(adm(), "PATCH", `/admin/reminders/${r.body.data.id}`, { done: true })).status).toBe(200);
    expect((await call(owner(), "GET", "/admin/reminders")).status).toBe(403);
    await prisma.adminReminder.delete({ where: { id: r.body.data.id } });
  });
});
