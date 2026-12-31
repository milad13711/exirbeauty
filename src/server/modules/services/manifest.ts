import { defineModule } from "../../platform/modules/types";
import { serviceRoutes } from "./routes";

/** تعریف خدمات — CRUD, staff assignment, archive. Tenant-scoped. */
export const servicesModule = defineModule({
  id: "services",
  version: "1.2.0",
  changelog: "New four-plan distribution and VAT on subscriptions",
  name: "تعریف خدمات",
  description: "خدمات، قیمت و مدت",
  category: "هسته",
  scope: "TENANT",
  core: true,
  requires: ["staff"],
  routes: serviceRoutes,
  defaultPlans: ["free", "artist", "team", "salon"],
});
