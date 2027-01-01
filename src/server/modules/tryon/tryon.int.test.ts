// Integration: the camera try-on is a salon-plan module; its colours are public, editing them is not.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_SHADES } from "@/lib/tryonShades";
import { prisma } from "../../db";
import { compile, dispatch } from "../../http/router";
import { allRoutes } from "../../routes";
import { signSession } from "../../platform/auth/session";
import { installModule } from "../../platform/modules/service";

const table = compile(allRoutes());
const stamp = Date.now();
let tenantId = "", slug = "", userId = "";

const call = async (auth: boolean, method: string, path: string, body?: unknown) => {
  const cookie: Record<string, string> = auth ? { cookie: `exir_session=${await signSession({ userId, name: "t", role: "OWNER", tenantId })}` } : {};
  const res = await dispatch(new Request(`http://localhost/api/v1${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: cookie }), path.split("/").filter(Boolean), table);
  return { status: res.status, body: await res.json() };
};

beforeAll(async () => {
  const plan = await prisma.plan.findUniqueOrThrow({ where: { code: "salon" } });
  slug = `tryon-${stamp}`;
  tenantId = (await prisma.tenant.create({ data: { name: "پرو", slug, subscription: { create: { planId: plan.id, status: "ACTIVE" } } } })).id;
  userId = (await prisma.user.create({ data: { name: "مالک", role: "OWNER", tenantId, phone: `0935${String(stamp).slice(-7)}` } })).id;
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.tenant.deleteMany({ where: { id: tenantId } });
});

describe("try-on", () => {
  it("is closed until the salon installs it", async () => {
    expect((await call(false, "GET", `/public/salons/${slug}/tryon`)).status).toBe(403);
    for (const m of ["calendar", "services", "lookbook", "tryon"]) await installModule(tenantId, m);
    const r = await call(false, "GET", `/public/salons/${slug}/tryon`);
    expect(r.status).toBe(200);
    expect(r.body.data.shades).toHaveLength(Object.values(DEFAULT_SHADES).flat().length);
  });

  it("replaces only the starter colours of the part the salon filled in", async () => {
    expect((await call(false, "POST", "/tryon/shades", { kind: "LIP", title: "مسی", color: "#aa5522" })).status).toBe(401);
    expect((await call(true, "POST", "/tryon/shades", { kind: "LIP", title: "مسی", color: "red" })).status).toBe(422);
    const added = await call(true, "POST", "/tryon/shades", { kind: "LIP", title: "مسی", color: "#aa5522" });
    expect(added.status).toBe(200);
    const shades = (await call(false, "GET", `/public/salons/${slug}/tryon`)).body.data.shades as { kind: string; title: string }[];
    expect(shades.filter((s) => s.kind === "LIP").map((s) => s.title)).toEqual(["مسی"]);
    expect(shades.filter((s) => s.kind === "NAIL")).toHaveLength(DEFAULT_SHADES.NAIL.length);
    expect((await call(true, "DELETE", `/tryon/shades/${added.body.data.id}`)).status).toBe(200);
  });
});
