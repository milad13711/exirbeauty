import { defineModule } from "../../platform/modules/types";
import { shopRoutes } from "./routes";

/** فروشگاه و پورسانت — the platform's online store: public storefront with Zarinpal checkout, orders fulfilled by the platform team, and commission credited to the salon whose link the order came through after the return window; the salon's wallet can pay a plan renewal; product recommendations from a customer's last service. Tenant-scoped (the storefront and admin routes are platform-level). */
export const shopModule = defineModule({
  id: "shop",
  version: "1.4.1",
  changelog: "نام محصول به اکس بیوتی تغییر کرد",
  name: "فروشگاه و پورسانت",
  description: "فروشگاه اکس بیوتی، لینک معرفی و توصیه‌ی محصول",
  category: "درآمد جدید",
  scope: "TENANT",
  addonPrice: 350000,
  requires: ["customers"],
  defaultPlans: ["salon"],
  routes: shopRoutes,
});
