import { defineModule } from "../../platform/modules/types";
import { lookbookRoutes } from "./routes";

/** گالری مدل‌ها — sample looks per service with their own price and time; customers pick one or send a photo while booking. Artist plan and up. */
export const lookbookModule = defineModule({
  id: "lookbook",
  version: "1.0.1",
  changelog: "Shown monthly price; installed for existing artist-and-up salons",
  name: "گالری مدل‌ها",
  description: "نمونه‌کار برای هر خدمت و انتخاب مدل هنگام رزرو",
  category: "مشتریان",
  scope: "TENANT",
  addonPrice: 530_000, // shown on the modules page; it comes with the plan and is not sold alone
  addonPurchasable: false,
  requires: ["calendar", "services"],
  defaultPlans: ["artist", "team", "salon"],
  routes: lookbookRoutes,
});
