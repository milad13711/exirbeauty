import { smsGateway } from ".";

// A salon's own panel on exirsms.ir (documented at https://api.exirsms.ir): POST JSON with the account's ApiKey header.
const BASE = "https://api.exirsms.ir/api";

export type PanelClient = {
  send(apiKey: string, sender: string, to: string, text: string): Promise<void>;
  credit(apiKey: string): Promise<{ credit: number; tariff: number }>;
};

async function call(apiKey: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}/${path}`, { method: "POST", headers: { ApiKey: apiKey, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10_000) });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !json || Number(json.status) !== 200) throw new Error(`exirsms ${path} failed (${res.status})`);
  return json;
}

const real: PanelClient = {
  send: async (apiKey, sender, to, text) => { await call(apiKey, "sendsms", { recipients: [to], sender, message: text }); },
  credit: async (apiKey) => { const r = await call(apiKey, "getcurrentcredit"); return { credit: Number(r.credit), tariff: Number(r.tariff) }; },
};
/** Outside production-with-a-provider nothing leaves the machine: messages go to the same log as the company line. */
const local: PanelClient = {
  send: async (_key, sender, to, text) => smsGateway().send(to, text, { sender }),
  credit: async () => ({ credit: 0, tariff: 0 }),
};

let override: PanelClient | null = null;
export const setPanelClient = (p: PanelClient | null) => { override = p; };
export const panelClient = (): PanelClient => override ?? (process.env.SMS_DRIVER === "limosms" ? real : local);
