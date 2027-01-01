import { z } from "zod";
import { prisma } from "../db";
import { badRequest } from "../http/errors";
import type { Route } from "../http/types";
import { parse } from "../http/validate";
import { isPushEndpoint, vapid } from "./notify";

const SALON = { roles: ["OWNER", "STAFF"] } as const;
const who = (c: Parameters<Route["handler"]>[0]) => {
  if (!c.tenantId) throw badRequest("سالن مشخص نیست");
  return { tenantId: c.tenantId, userId: c.session!.userId, manager: c.session!.role === "OWNER" };
};
/** Managers see the salon's notices; an artist sees the ones addressed to them. */
const mine = (w: ReturnType<typeof who>) => ({ tenantId: w.tenantId, userId: w.manager ? null : w.userId });

export const notifyRoutes: Route[] = [
  {
    method: "GET", path: "/notifications", auth: SALON, whileSuspended: true,
    handler: async (c) => {
      const w = who(c);
      const [items, unread] = await Promise.all([
        prisma.notification.findMany({ where: mine(w), orderBy: { createdAt: "desc" }, take: 20 }),
        prisma.notification.count({ where: { ...mine(w), readAt: null } }),
      ]);
      return { items, unread };
    },
  },
  { method: "POST", path: "/notifications/read", auth: SALON, whileSuspended: true, handler: async (c) => { await prisma.notification.updateMany({ where: { ...mine(who(c)), readAt: null }, data: { readAt: new Date() } }); } },
  { method: "GET", path: "/push/key", auth: SALON, handler: async () => ({ publicKey: (await vapid()).publicKey }) },
  {
    method: "POST", path: "/push/subscribe", auth: SALON,
    handler: async (c) => {
      const w = who(c), { endpoint } = parse(z.object({ endpoint: z.string().max(600) }), await c.body());
      if (!isPushEndpoint(endpoint)) throw badRequest("نشانی اعلان معتبر نیست");
      await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, tenantId: w.tenantId, userId: w.userId }, update: { tenantId: w.tenantId, userId: w.userId } });
    },
  },
];
