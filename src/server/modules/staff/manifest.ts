import { defineModule } from "../../platform/modules/types";
import { staffRoutes } from "./routes";

/** مدیریت متخصص‌ها — CRUD, weekly schedule, leaves, OTP login invite; enforces the plan's staff limit. */
export const staffModule = defineModule({
  id: "staff",
  version: "1.2.0",
  changelog: "New four-plan distribution and VAT on subscriptions",
  name: "مدیریت متخصص‌ها",
  description: "پرسنل، ساعت کاری و مرخصی",
  category: "هسته",
  scope: "TENANT",
  core: true,
  routes: staffRoutes,
  defaultPlans: ["free", "artist", "team", "salon"],
});
