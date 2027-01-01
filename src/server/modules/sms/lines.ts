import { prisma } from "../../db";
import { smsProviderStatus } from "../../platform/sms/config";

// The company's shared lines and their markups, edited by the platform admin.
const KEY = "sms.lines";
export type LineSettings = { vipSender: string; eventSender: string; vipPct: number; eventPct: number; creditUnit: "toman" | "rial" };

export async function lineSettings(): Promise<LineSettings> {
  const v = ((await prisma.platformSetting.findUnique({ where: { key: KEY } }))?.value ?? {}) as Partial<LineSettings>;
  // Until a VIP number is set, the provider's default sender is the VIP line.
  return { vipSender: v.vipSender || (await smsProviderStatus()).sender, eventSender: v.eventSender ?? "", vipPct: v.vipPct ?? 15, eventPct: v.eventPct ?? 25, creditUnit: v.creditUnit ?? "toman" };
}
export async function saveLineSettings(l: LineSettings) {
  await prisma.platformSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: l }, update: { value: l } });
  return l;
}
