import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { prisma } from "../db";
import { seal, unseal } from "./sms/config";

// In-app notifications for a salon, plus a Web Push "wake up" to subscribed phones (no payload: the service worker
// shows a fixed text and the bell holds the details). VAPID (RFC 8292) needs only node's crypto.

const MANAGERS = ["OWNER"] as const;
const KEY = "push.vapid";
type Vapid = { publicKey: string; privateEnc: string };

export async function vapid(): Promise<Vapid> {
  const row = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  if (row) return row.value as Vapid;
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = publicKey.export({ format: "jwk" });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]);
  const v: Vapid = { publicKey: raw.toString("base64url"), privateEnc: seal(privateKey.export({ format: "pem", type: "pkcs8" }).toString()) };
  // Two first requests at once: whoever wrote first wins.
  await prisma.platformSetting.createMany({ data: { key: KEY, value: v }, skipDuplicates: true });
  return (await prisma.platformSetting.findUniqueOrThrow({ where: { key: KEY } })).value as Vapid;
}

/** The server only ever calls the browsers' own push services, whatever a client claims its endpoint is. */
export function isPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}

export type PushSender = (endpoint: string) => Promise<number>;
const webPush: PushSender = async (endpoint) => {
  const v = await vapid();
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${b64({ typ: "JWT", alg: "ES256" })}.${b64({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: process.env.APP_URL ?? "https://localhost" })}`;
  const sig = sign("sha256", Buffer.from(body), { key: createPrivateKey(unseal(v.privateEnc)), dsaEncoding: "ieee-p1363" }).toString("base64url");
  const res = await fetch(endpoint, { method: "POST", headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${body}.${sig}, k=${v.publicKey}`, "Content-Length": "0" }, signal: AbortSignal.timeout(5000) });
  return res.status;
};
let override: PushSender | null = null;
export const setPushSender = (p: PushSender | null) => { override = p; };

/** One row for the salon's managers and one per named user (the artist who was asked), then a push to their devices. */
export async function notify(tenantId: string, n: { title: string; body: string; href?: string; announcementId?: string }, userIds: string[] = []): Promise<void> {
  const owners = await prisma.user.findMany({ where: { tenantId, role: { in: [...MANAGERS] }, active: true }, select: { id: true } });
  const extra = userIds.filter((id) => !owners.some((o) => o.id === id));
  await prisma.notification.createMany({ data: [null, ...extra].map((userId) => ({ tenantId, userId, title: n.title, body: n.body, href: n.href ?? "", announcementId: n.announcementId }))  });
  const subs = await prisma.pushSubscription.findMany({ where: { tenantId, userId: { in: [...owners.map((o) => o.id), ...extra] } } });
  if (!subs.length) return;
  // Never make the customer's request wait for a push service.
  void Promise.all(subs.map(async (s) => {
    try {
      const status = await (override ?? webPush)(s.endpoint);
      if (status === 404 || status === 410) await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
    } catch (e) { console.error("[push] failed", e instanceof Error ? e.message : e); }
  }));
}
