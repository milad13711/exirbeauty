"use client";
import { useState } from "react";
import { Button, Card, CardHead, Field, fieldCls } from "@/components/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { useQuery } from "@/lib/useQuery";

const where = { panel: "از همین پنل", server: "از تنظیمات سرور", none: "تنظیم نشده" };

/** The token field is write-only: a saved key is never loaded back into the page. */
export function SmsProviderCard() {
  const q = useQuery(() => crm.smsProvider(), []);
  const [apiKey, setApiKey] = useState("");
  const [sender, setSender] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!q.data) return null; // admins without access simply don't see the card
  const number = sender ?? q.data.sender;

  async function save() {
    setMsg(null); setBusy(true);
    try {
      const r = await crm.saveSmsProvider(apiKey, number);
      setApiKey(""); setMsg({ ok: true, t: `ذخیره شد. پیامک آزمایشی به موبایل منتهی به ${r.phoneHint} ارسال شد.` }); await q.reload();
    } catch (e) { setMsg({ ok: false, t: errorText(e) }); } finally { setBusy(false); }
  }

  return (
    <Card className="mb-5 p-5">
      <CardHead title="سرویس پیامک (LimoSMS)" hint={`منبع فعلی توکن: ${where[q.data.source]}`} />
      <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="grid gap-3 sm:grid-cols-2">
        <Field label="توکن (ApiKey)"><input type="password" dir="ltr" autoComplete="off" className={fieldCls} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={q.data.source === "panel" ? "برای تغییر، توکن تازه را وارد کنید" : ""} /></Field>
        <Field label="شماره‌ی فرستنده"><input dir="ltr" inputMode="numeric" className={fieldCls} value={number} onChange={(e) => setSender(e.target.value)} /></Field>
        {msg && <p role="status" className={`rounded-xl p-2.5 text-xs sm:col-span-2 ${msg.ok ? "bg-sagesoft text-sage" : "bg-dangersoft text-danger"}`}>{msg.t}</p>}
        <div className="sm:col-span-2"><Button type="submit" disabled={busy || !apiKey.trim() || !number.trim()}>{busy ? "در حال ارسال آزمایشی…" : "ذخیره و ارسال آزمایشی"}</Button></div>
      </form>
    </Card>
  );
}
