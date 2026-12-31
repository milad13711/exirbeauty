import { defineModule } from "../../platform/modules/types";
import { networkRoutes } from "./routes";

/** شبکه خدمات جانبی — salons ask the platform's partner network for insurance, equipment, hiring, supplies…; one open request per category; the platform team works the queue. Tenant-scoped. */
export const networkModule = defineModule({
  id: "network",
  version: "1.1.1",
  changelog: "نام محصول به اکس بیوتی تغییر کرد",
  name: "شبکه خدمات جانبی",
  description: "بیمه، تجهیزات، استخدام و …",
  category: "رشد",
  scope: "TENANT",
  addonPrice: 190000,
  defaultPlans: [], // an add-on: bought separately, in no plan by default
  routes: networkRoutes,
});
