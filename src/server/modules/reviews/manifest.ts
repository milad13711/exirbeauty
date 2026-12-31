import { defineModule } from "../../platform/modules/types";
import { reviewRoutes } from "./routes";
import { onSaleCreated } from "./service";

/** نظرسنجی و اعتبار — after a service invoice the customer gets an SMS link to rate it; happy ratings are invited to be public, unhappy ones reach the owner privately; replies, resolution, per-staff scores. Tenant-scoped. */
export const reviewsModule = defineModule({
  id: "reviews",
  version: "1.2.0",
  changelog: "New four-plan distribution and VAT on subscriptions",
  name: "نظرسنجی و اعتبار",
  description: "نظرسنجی خودکار بعد از خدمت و مدیریت شکایت",
  category: "ارتباط با مشتری",
  scope: "TENANT",
  addonPrice: 190000,
  requires: ["sms", "cashier"],
  defaultPlans: ["artist", "team", "salon"],
  routes: reviewRoutes,
  events: { "sale.created": onSaleCreated },
});
