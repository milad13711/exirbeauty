import { defineModule } from "../../platform/modules/types";
import { campaignRoutes } from "./routes";

/** کمپین و بازاریابی — SMS to an audience chosen by rules (inactivity, tier, birthday month, spend, service), cost preview, scheduling, frequency cap and sales attribution. Tenant-scoped. */
export const campaignsModule = defineModule({
  id: "campaigns",
  version: "1.2.0",
  changelog: "New four-plan distribution and VAT on subscriptions",
  name: "کمپین و بازاریابی",
  description: "ساخت کمپین با شرط‌های ترکیبی مخاطب",
  category: "ارتباط با مشتری",
  scope: "TENANT",
  addonPrice: 290000,
  requires: ["sms", "customers"],
  defaultPlans: ["team", "salon"],
  routes: campaignRoutes,
});
