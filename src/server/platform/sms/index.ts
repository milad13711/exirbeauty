import { smsConfig, type SmsConfig } from "./config";

export interface SmsGateway {
  /** `sender` picks a company line other than the default one. */
  send(to: string, text: string, opts?: { sender?: string }): Promise<void>;
}

let override: SmsGateway | null = null;
/** Tests inject a fake gateway here. */
export const setSmsGateway = (g: SmsGateway | null) => { override = g; };

/** Limo SMS — https://api.limosms.com (header `ApiKey`, POST /api/sendsms). */
async function limoSend(cfg: SmsConfig, to: string, text: string): Promise<void> {
  const res = await fetch("https://api.limosms.com/api/sendsms", {
    method: "POST",
    headers: { "content-type": "application/json", ApiKey: cfg.apiKey },
    body: JSON.stringify({ SenderNumber: cfg.sender, Message: text, MobileNumber: [to], SendToBlocksNumber: false }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  // The API answers with camelCase today and documents PascalCase; accept both.
  const ok = body && (body.success ?? body.Success) === true;
  if (!res.ok || !ok) throw new Error(`LimoSMS send failed (${res.status}): ${String(body?.message ?? body?.Message ?? "no body")}`);
}

const limoSms: SmsGateway = { send: async (to, text, opts) => { const c = await smsConfig(); return limoSend(opts?.sender ? { ...c, sender: opts.sender } : c, to, text); } };

/** Dev only: prints the message in the server log instead of sending (no credit spent). */
const consoleSms: SmsGateway = {
  async send(to, text) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS_DRIVER=console is not allowed in production");
    console.log(`[sms:console] to=${to}\n${text}`);
  },
};

export function smsGateway(): SmsGateway {
  if (override) return override;
  return (process.env.SMS_DRIVER ?? "console") === "limosms" ? limoSms : consoleSms;
}

/** Sends one message with a candidate provider account, so a wrong key is caught before it replaces the working one. */
export async function sendTest(cfg: SmsConfig, to: string, text: string): Promise<void> {
  if (!override && process.env.SMS_DRIVER === "limosms") return limoSend(cfg, to, text);
  await smsGateway().send(to, text);
}
