import { defineModule } from "../../platform/modules/types";
import { peopleRoutes } from "./routes";
import { seedOccasions } from "./service";

/** پرسنل و مناسبت‌ها — staff files and private documents, e-signed contracts, birthdays and occasions on the calendar, theme of the day and SMS triggers. Team and salon plans only. */
export const peopleModule = defineModule({
  id: "people",
  version: "1.1.0",
  changelog: "Customers' dated occasions on the calendar",
  name: "پرسنل و مناسبت‌ها",
  description: "پرونده و قرارداد پرسنل، تولدها و مناسبت‌ها روی تقویم",
  category: "عملیات",
  scope: "TENANT",
  addonPrice: 0,
  addonPurchasable: false,
  requires: ["customers"], // SMS triggers also need the sms module; the rest works without it
  defaultPlans: ["team", "salon"],
  onInstall: seedOccasions,
  routes: peopleRoutes,
});
