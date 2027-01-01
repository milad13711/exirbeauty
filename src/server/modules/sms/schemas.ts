import { z } from "zod";
import { MAX_TEXT } from "./text";

const text = z.string().trim().min(1).max(MAX_TEXT);
const id = z.string().min(1).max(40);

export const sendBody = z.object({ customerId: id.nullish(), phone: z.string().trim().max(20).optional(), text });
export const topupBody = z.object({ packageId: id });
export const scenarioBody = z.object({ enabled: z.boolean().optional(), template: text.optional() }).refine((b) => b.enabled !== undefined || b.template !== undefined, "چیزی برای تغییر ارسال نشده");
export const thresholdBody = z.object({ lowThreshold: z.number().int().min(0).max(100_000_000) });
export const listQuery = z.object({ status: z.enum(["SENT", "FAILED", "BLOCKED", "QUEUED"]).optional(), limit: z.coerce.number().int().min(1).max(200).default(50) });
export const statsQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

export const pricingBody = z.object({ sell: z.number().int().min(1).max(100_000) });
export const packageBody = z.object({ name: z.string().trim().min(1).max(60), price: z.number().int().min(10_000).max(1_000_000_000), bonusPct: z.number().int().min(0).max(100).default(0), sortOrder: z.number().int().min(0).max(1000).default(0) });
export const packagePatch = z.object({ name: z.string().trim().min(1).max(60), price: z.number().int().min(10_000).max(1_000_000_000), bonusPct: z.number().int().min(0).max(100), sortOrder: z.number().int().min(0).max(1000), active: z.boolean() }).partial();
export const adjustBody = z.object({ tenantId: id, delta: z.number().int().min(-1_000_000_000).max(1_000_000_000).refine((n) => n !== 0, "مقدار صفر مجاز نیست"), note: z.string().trim().min(1).max(200) });

export const linesBody = z.object({ autoLine: z.enum(["VIP", "EVENT", "PANEL_VIP", "PANEL_EVENT", "PANEL_DEDICATED"]).optional(), manualLine: z.enum(["VIP", "EVENT", "DEDICATED"]).optional() });
export const customBody = z.object({ title: z.string().trim().min(2).max(60), trigger: z.enum(["AFTER_VISIT", "BEFORE_APPT", "INACTIVE"]), offset: z.number().int().min(1).max(365), template: text }).refine((b) => b.trigger !== "BEFORE_APPT" || b.offset <= 168, "حداکثر ۱۶۸ ساعت");
export const customPatch = z.object({ enabled: z.boolean().optional(), template: text.optional() });
export const reviewBody = z.object({ id: z.string().min(1).max(100), approve: z.boolean(), expected: z.string().max(1000), note: z.string().trim().max(300).default("") });
export const lineSettingsBody = z.object({ vipSender: z.string().trim().regex(/^\+?\d{0,20}$/), eventSender: z.string().trim().regex(/^\+?\d{0,20}$/), vipPct: z.number().int().min(0).max(200), eventPct: z.number().int().min(0).max(200), creditUnit: z.enum(["toman", "rial"]) });
export const panelDecision = z.discriminatedUnion("action", [
  z.object({ action: z.literal("activate"), apiKey: z.string().trim().min(8).max(300) }),
  z.object({ action: z.literal("reject"), note: z.string().trim().min(2).max(300) }),
]);
const digitsOnly = z.string().trim().regex(/^\d{4}$/, "چهار رقم انگلیسی وارد کنید");
export const numberBody = z.object({ digits: digitsOnly });
export const offersBody = z.object({ offers: z.array(z.object({ number: z.string().trim().regex(/^\d{6,20}$/), price: z.number().int().min(10_000).max(2_000_000_000) })).min(1).max(10) });
export const chooseBody = z.object({ number: z.string().trim().max(20) });
const file = z.object({ name: z.string().trim().min(1).max(120), mime: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]), data: z.string().min(1).max(2_900_000) });
export const fileBody = file;
export const numberStatus = z.object({ status: z.enum(["SUBMITTED", "ACTIVE", "REJECTED"]), note: z.string().trim().max(300).default("") });
