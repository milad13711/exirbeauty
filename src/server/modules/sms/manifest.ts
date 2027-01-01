import { defineModule } from "../../platform/modules/types";
import { smsRoutes } from "./routes";
import { onWaitlistJoined, onAppointmentRequested, onAppointmentCreated, onAppointmentMoved, onAppointmentStatus } from "./service";

/** پیامک و سناریوهای خودکار — prepaid credit (Zarinpal top-up), manual send, editable automatic scenarios (confirm/move/cancel/reminders/thanks/birthday), history & stats. Tenant-scoped. */
export const smsModule = defineModule({
  id: "sms",
  version: "2.0.1",
  changelog: "Waitlist alert, readable line names, panel sign-up button",
  name: "پیامک و سناریوهای خودکار",
  description: "خط اختصاصی، اعتبار لحظه‌ای و ارسال خودکار با کنترل کامل",
  category: "ارتباط با مشتری",
  scope: "TENANT",
  addonPrice: 0,
  defaultPlans: ["artist", "team", "salon"],
  routes: smsRoutes,
  events: { "waitlist.joined": onWaitlistJoined, "appointment.requested": onAppointmentRequested, "appointment.created": onAppointmentCreated, "appointment.status": onAppointmentStatus, "appointment.moved": onAppointmentMoved },
});
