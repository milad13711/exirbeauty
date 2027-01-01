import { defineModule } from "../../platform/modules/types";
import { lookbookRoutes } from "./routes";

/** گالری مدل‌ها — sample looks per service with their own price and time; customers pick one or send a photo while booking. Artist plan and up. */
export const lookbookModule = defineModule({
  id: "lookbook",
  version: "1.0.0",
  changelog: "First version: gallery per service, pick or upload while booking, extra price and time",
  name: "گالری مدل‌ها",
  description: "نمونه‌کار برای هر خدمت و انتخاب مدل هنگام رزرو",
  category: "مشتریان",
  scope: "TENANT",
  addonPrice: 0,
  addonPurchasable: false,
  requires: ["calendar", "services"],
  defaultPlans: ["artist", "team", "salon"],
  routes: lookbookRoutes,
});
