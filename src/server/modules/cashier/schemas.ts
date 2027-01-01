import { z } from "zod";
import { isRealDate } from "../calendar/availability";

const text = (max: number) => z.string().trim().max(max);
const id = z.string().min(1).max(40);
const money = z.number().int().min(0).max(1_000_000_000);
export const dateStr = z.string().refine(isRealDate, "تاریخ باید یک روز معتبر به شکل YYYY-MM-DD باشد");

// Debts, expenses and day closing only involve real money; invoices can also be paid from the club wallet (loyalty) or a gift card.
const method = z.enum(["CASH", "CARD", "ONLINE"]);
const saleMethod = z.enum(["CASH", "CARD", "ONLINE", "WALLET", "GIFT"]);

export const line = z.object({
  kind: z.enum(["SERVICE", "PRODUCT", "OTHER", "GIFT"]), // GIFT lines are created only by the gift-card module
  refId: id.nullish(),
  name: text(120).min(1),
  qty: z.number().int().min(1).max(999),
  price: money,
  staffId: id.nullish(),
  commissionPct: z.number().int().min(0).max(100).optional(),
});

export const saleBody = z.object({
  customerId: id.nullish(),
  customerName: text(80).default(""),
  apptId: id.nullish(),
  lines: z.array(line).max(50).default([]),
  discountPct: z.number().int().min(0).max(100).default(0),
  payments: z.array(z.object({ method: saleMethod, amount: z.number().int().min(1).max(1_000_000_000), ref: text(60).default(""), accountId: id.nullish() })).max(6).default([]),
  note: text(300).default(""),
});
export type SaleBody = z.infer<typeof saleBody>;

export const voidBody = z.object({ reason: text(200).min(3, "دلیل ابطال را بنویسید") });
export const salesQuery = z.object({ date: dateStr.optional(), from: dateStr.optional(), to: dateStr.optional(), customerId: id.optional(), status: z.enum(["PAID", "DEBT", "VOID"]).optional(), apptIds: z.string().max(4000).optional() });
export const rangeQuery = z.object({ from: dateStr, to: dateStr.optional() });

export const expenseBody = z.object({ title: text(100).min(2), amount: z.number().int().min(1).max(1_000_000_000), method: z.enum(["CASH", "CARD"]), accountId: id.nullish(), category: text(40).default(""), date: dateStr.optional() });
export const debtPayBody = z.object({ customerId: id, amount: z.number().int().min(1).max(1_000_000_000), method, accountId: id.nullish() });
const last4 = z.string().trim().regex(/^(\d{4})?$/, "فقط ۴ رقم آخر کارت");
export const accountBody = z.object({ kind: z.enum(["CASHBOX", "BANK", "PERSONAL"]), name: text(60).min(2), staffId: id.nullish(), cardLast4: last4.default("") });
export const accountPatch = z.object({ name: text(60).min(2).optional(), active: z.boolean().optional(), cardLast4: last4.optional() });
export const closeBody = z.object({ countedCash: money, note: text(300).default("") });
export const refundPayBody = z.object({ method: z.enum(["CASH", "CARD"]), accountId: id.nullish() });
export const settleBody = z.object({ staffId: id, amount: z.number().int().min(1).max(1_000_000_000), method: z.enum(["CASH", "CARD"]), accountId: id.nullish() });
