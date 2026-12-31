import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { prisma } from "../../db";
import { env } from "../../env";

/** The SMS provider account set from the admin panel. The API key is stored encrypted and is never sent back to a browser. */
const KEY = "sms.provider";
type Stored = { sender?: string; apiKeyEnc?: string };
export type SmsConfig = { apiKey: string; sender: string };

const cipherKey = () => createHash("sha256").update(`sms-provider:${env().AUTH_SECRET}`).digest();

export function seal(text: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function unseal(sealed: string): string {
  const b = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", cipherKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

const stored = async () => ((await prisma.platformSetting.findUnique({ where: { key: KEY } }))?.value ?? {}) as Stored;

/** Panel settings win once a key is saved there; until then the server's environment is used (never a mix of the two). */
export async function smsConfig(): Promise<SmsConfig> {
  const s = await stored();
  if (s.apiKeyEnc && s.sender) return { apiKey: unseal(s.apiKeyEnc), sender: s.sender };
  const apiKey = process.env.LIMOSMS_API_KEY, sender = process.env.LIMOSMS_SENDER;
  if (!apiKey || !sender) throw new Error("SMS provider is not configured");
  return { apiKey, sender };
}

export async function smsProviderStatus() {
  const s = await stored();
  return { sender: s.sender ?? process.env.LIMOSMS_SENDER ?? "", source: s.apiKeyEnc ? ("panel" as const) : process.env.LIMOSMS_API_KEY ? ("server" as const) : ("none" as const) };
}

export async function saveSmsConfig(c: SmsConfig): Promise<void> {
  const value = { sender: c.sender, apiKeyEnc: seal(c.apiKey) };
  await prisma.platformSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
