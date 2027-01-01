// Integration: automatic messages (once each, in daytime), thank-yous, payment tags and the income split.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../db";
import { setSmsGateway } from "../sms";
import { income } from "../admin/reports";
import { tagPayment } from "../payments/tag";
import { afterPurchase, history, listMessages, runDue } from "./service";

const DAY = 86_400_000;
const noon = new Date("2030-03-10T12:00:00+03:30");
const night = new Date("2030-03-10T02:00:00+03:30");
const texts: { to: string; text: string }[] = [];
let paid: string, free: string;

beforeAll(async () => {
  setSmsGateway({ send: async (to: string, text: string) => { texts.push({ to, text }); } } as never);
  const plan = async (code: string) => (await prisma.plan.findUniqueOrThrow({ where: { code } })).id;
  const salon = async (name: string, code: string, expiresAt: Date | null, phone: string) => (await prisma.tenant.create({ data: {
    name, slug: `${name}-${Date.now()}`, createdAt: new Date(noon.getTime() - 100 * DAY),
    subscription: { create: { planId: await plan(code), status: "ACTIVE", expiresAt } },
    users: { create: { role: "OWNER", name: "مریم", phone } },
  } })).id;
  paid = await salon("life-paid", "artist", new Date(noon.getTime() + 2 * DAY), `0937${Date.now() % 10_000_000}`);
  free = await salon("life-free", "free", null, `0936${Date.now() % 10_000_000}`);
});
afterAll(async () => {
  setSmsGateway(null as never);
  await prisma.lifecycleSend.deleteMany({ where: { tenantId: { in: [paid, free] } } });
  await prisma.payment.deleteMany({ where: { tenantId: { in: [paid, free] } } });
  await prisma.tenant.deleteMany({ where: { id: { in: [paid, free] } } });
});

const mine = (tenantId: string) => prisma.lifecycleSend.findMany({ where: { tenantId }, orderBy: { createdAt: "asc" } });

describe("automatic messages", () => {
  it("sends nothing at night", async () => {
    await runDue(night);
    expect(await mine(paid)).toHaveLength(0);
  });

  it("warns before the end with a link in the text, and only once", async () => {
    await runDue(noon);
    await runDue(noon);
    const sends = (await mine(paid)).filter((s) => s.trigger === "EXPIRING");
    expect(sends).toHaveLength(1);
    expect(sends[0].body).toContain("مریم");
    expect(sends[0].sms).toBe("SENT");
    expect(texts.some((t) => t.text.includes("/settings?tab=plan"))).toBe(true);
    expect(await prisma.notification.count({ where: { tenantId: paid, title: sends[0].title } })).toBe(1);
  });

  it("gives a free salon one tip at a time", async () => {
    await runDue(new Date(noon.getTime() + 60_000));
    expect((await mine(free)).filter((s) => s.trigger === "TIPS_FREE")).toHaveLength(1);
    await runDue(new Date(noon.getTime() + 11 * DAY));
    const tips = (await mine(free)).filter((s) => s.trigger === "TIPS_FREE");
    expect(new Set(tips.map((t) => t.messageId)).size).toBe(2);
  });

  it("writes on the day the plan ends", async () => {
    await runDue(new Date(noon.getTime() + 2 * DAY + 3_600_000));
    expect((await mine(paid)).filter((s) => s.trigger === "EXPIRED")).toHaveLength(1);
  });

  it("tags purchases and thanks for a first purchase and a renewal differently", async () => {
    const pay = (kind: "PLAN" | "SMS_TOPUP", planCode: string | null, at: number) => prisma.payment.create({ data: { tenantId: paid, kind, planCode, amount: 1000, description: "t", status: "PAID", paidAt: new Date(at) } });
    const first = await pay("PLAN", "artist", noon.getTime() - 3000);
    const again = await pay("PLAN", "artist", noon.getTime() - 2000);
    const other = await pay("PLAN", "team", noon.getTime() - 1000);
    const sms = await pay("SMS_TOPUP", null, noon.getTime());
    expect([await tagPayment(first.id), await tagPayment(again.id), await tagPayment(other.id), await tagPayment(sms.id)]).toEqual(["FIRST", "RENEWAL", "SWITCH", "FIRST"]);
    await afterPurchase(paid, first.id, "PLAN", "FIRST");
    await afterPurchase(paid, first.id, "PLAN", "FIRST");
    await afterPurchase(paid, again.id, "PLAN", "RENEWAL");
    const triggers = (await mine(paid)).map((s) => s.trigger);
    expect(triggers.filter((t) => t === "FIRST_PURCHASE")).toHaveLength(1);
    expect(triggers.filter((t) => t === "RENEWAL")).toHaveLength(1);
    const rows = await income("2030-03-10", "2030-03-10");
    expect(rows.find((r) => r.kind === "PLAN" && r.tag === "RENEWAL")).toMatchObject({ count: 1, amount: 1000 });
    expect(rows.find((r) => r.kind === "SMS_TOPUP")).toMatchObject({ tag: "FIRST" });
  });

  it("shows the history and counts to the admin", async () => {
    expect((await history()).some((h) => h.salon === "life-paid")).toBe(true);
    expect((await listMessages()).find((m) => m.id === "expiring3")!.sent).toBeGreaterThan(0);
  });
});
