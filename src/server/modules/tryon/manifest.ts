import { defineModule } from "../../platform/modules/types";
import { tryonRoutes } from "./routes";

/** پرو مجازی — the customer tries lip, blush, hair and nail colours on their own camera picture. Salon plan. */
export const tryonModule = defineModule({
  id: "tryon",
  version: "1.0.0",
  changelog: "First release: lips, blush, hair and nails on the camera; save or attach to a booking",
  name: "پرو مجازی",
  description: "مشتری رنگ رژ، گونه، مو و ناخن را با دوربین روی خودش امتحان می‌کند",
  category: "مشتریان",
  scope: "TENANT",
  addonPurchasable: false,
  requires: ["calendar", "services", "lookbook"],
  defaultPlans: ["salon"],
  routes: tryonRoutes,
});
