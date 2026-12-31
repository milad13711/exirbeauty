import { defineModule } from "../../platform/modules/types";
import { finderRoutes } from "./routes";

/** Public map directory: self-serve listings, reviews, appointment requests, admin moderation. Platform-scoped (no tenant). */
export const finderModule = defineModule({
  id: "finder",
  version: "1.3.1",
  changelog: "نام ماژول به سالن‌یاب تغییر کرد",
  name: "سالن‌یاب (نقشه‌ی متخصص‌ها)",
  description: "پروفایل عمومی روی نقشه، نظر مشتری و درخواست نوبت",
  category: "رشد",
  scope: "PLATFORM",
  core: true,
  addonPurchasable: false,
  defaultPlans: ["free", "artist", "team", "salon"],
  routes: finderRoutes,
});
