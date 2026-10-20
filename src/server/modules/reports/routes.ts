import type { Route } from "../../http/types";
import { badRequest, forbidden } from "../../http/errors";
import { planLimits } from "../../platform/limits";
import * as svc from "./service";

const OWNER_UP = { roles: ["OWNER", "ADMIN", "SUPER_ADMIN"] } as const;
const tid = (t: string | null) => { if (!t) throw badRequest("سالن مشخص نیست (ادمین باید هدر x-tenant-id بفرستد)"); return t; };

export const reportsRoutes: Route[] = [
  // Money totals are owner-level, like the cashier's own reports.
  // The home dashboard follows the plan's `dashboard` flag (on in every plan, free included), not the Reports add-on.
  {
    method: "GET", path: "/reports/dashboard", auth: OWNER_UP, module: false,
    handler: async (c) => {
      if ((await planLimits(tid(c.tenantId))).dashboard !== true) throw forbidden("داشبورد جزو پلن فعلی شما نیست", "MODULE_NOT_ACTIVE");
      return svc.dashboard(tid(c.tenantId));
    },
  },
];
