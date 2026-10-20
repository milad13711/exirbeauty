import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { HttpError, conflict } from "../http/errors";
import { checkCode } from "./auth/otp";
import { createTenant } from "./tenants";

export type SignupInput = { phone: string; code: string; ownerName: string; salonName: string; city: string };

const randomSlug = () => `salon-${randomBytes(4).toString("hex")}`;

/**
 * Self-serve sign-up: verifies the SMS code, then creates the salon on the free plan, its owner account
 * and the owner as the first specialist — services and prices are left for the owner to enter.
 */
export async function signup(input: SignupInput) {
  if (await prisma.user.count({ where: { phone: input.phone } })) throw conflict("این شماره قبلاً ثبت‌نام کرده است؛ از صفحه‌ی ورود وارد شوید", "PHONE_TAKEN");
  await checkCode(input.phone, input.code);
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const t = await createTenant({ name: input.salonName, slug: randomSlug(), city: input.city, planCode: "free" }, tx);
        const user = await tx.user.create({ data: { role: "OWNER", name: input.ownerName, phone: input.phone, tenantId: t.id }, select: { id: true, name: true, role: true, tenantId: true } });
        await tx.staff.create({ data: { tenantId: t.id, name: input.ownerName, title: "مدیر سالن", phone: input.phone, commissionPct: 0 } });
        return { user, tenant: t };
      });
    } catch (e) {
      // Two sign-ups racing for one phone, or (astronomically rarely) a slug collision.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const target = String((e.meta as { target?: unknown } | undefined)?.target ?? "");
        if (target.includes("phone")) throw conflict("این شماره قبلاً ثبت‌نام کرده است؛ از صفحه‌ی ورود وارد شوید", "PHONE_TAKEN");
        if (attempt < 2) continue;
      }
      if (e instanceof HttpError && e.code === "SLUG_TAKEN" && attempt < 2) continue;
      throw e;
    }
  }
}
