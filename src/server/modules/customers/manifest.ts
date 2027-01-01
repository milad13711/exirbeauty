import { defineModule } from "../../platform/modules/types";
import { customerRoutes } from "./routes";

/** پروفایل و پرونده‌ی زیبایی مشتری — CRUD, search, beauty profile, service history, bulk import. Tenant-scoped. */
export const customersModule = defineModule({
  id: "customers",
  version: "1.4.1",
  changelog: "Paid total counts collected money; debt and unbilled shown apart",
  name: "پروفایل و پرونده‌ی زیبایی مشتری",
  description: "پرونده‌ی ۳۶۰ درجه‌ی مشتری",
  category: "هسته",
  scope: "TENANT",
  core: true,
  routes: customerRoutes,
  defaultPlans: ["free", "artist", "team", "salon"],
});
