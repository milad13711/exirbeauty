import { z } from "zod";
import { isRealDate } from "../calendar/availability";

const text = (max: number) => z.string().trim().max(max);
const date = z.string().refine(isRealDate, "تاریخ معتبر نیست");

export const profileBody = z.object({
  birthDate: date.nullable().default(null),
  startDate: date.nullable().default(null),
  instagram: text(40).regex(/^@?[A-Za-z0-9._]*$/, "آیدی اینستاگرام معتبر نیست").default(""),
  nationalId: text(10).regex(/^(\d{10})?$/, "کد ملی ۱۰ رقم است").default(""),
  emergencyPhone: text(15).default(""),
});
export const documentBody = z.object({ kind: z.enum(["NATIONAL_CARD", "PHOTO", "OTHER"]), title: text(80).default(""), dataUrl: z.string().min(20) });
export const contractBody = z.object({ title: text(120).min(3), body: text(20_000).min(20, "متن قرارداد خیلی کوتاه است") });
export const signBody = z.object({ name: text(80).min(3, "نام کامل خود را بنویسید"), signature: z.string().max(200_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "امضا کشیده نشده"), hash: z.string().length(64), agree: z.literal(true) });
export const occasionBody = z.object({
  title: text(60).min(2), jm: z.number().int().min(1).max(12), jd: z.number().int().min(1).max(31), jy: z.number().int().min(1400).max(1500).nullish(),
  color: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(""),
  smsOwner: z.boolean().default(false), smsStaff: z.boolean().default(false), smsCustomers: z.boolean().default(false),
  message: text(300).default(""),
});
export const configBody = z.object({ birthdayStaff: z.boolean(), birthdayOwner: z.boolean() });
export const rangeQuery = z.object({ from: date, to: date });
