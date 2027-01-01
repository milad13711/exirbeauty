"use client";
import { useEffect, useState } from "react";
import { Card, CardHead, Badge, Button, Field, FormActions, FormGrid, PageTitle, fieldCls } from "@/components/ui";
import { Loaded, Notice, STATE, dayTime, useAction } from "@/components/live/admin";
import { adminApi, type Audience, type SalonState } from "@/lib/adminApi";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faNum } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const LINKS = [["", "بدون لینک"], ["/dashboard", "صفحه‌ی خانه"], ["/settings", "تنظیمات و اشتراک"], ["/sms", "پیامک"], ["/modules", "ماژول‌ها"], ["/support", "پشتیبانی"]] as const;

export default function AdminAnnouncements() {
  const me = useQuery(() => crm.me(), []);
  const plans = useQuery(crm.plans, []);
  const salons = useQuery(adminApi.salons, []);
  const history = useQuery(adminApi.announcements, []);
  const act = useAction(history.reload);
  const [to, setTo] = useState<"all" | "plan" | "state" | "salon">("all");
  const [planCode, setPlanCode] = useState("free");
  const [state, setState] = useState<SalonState | "EXPIRING">("EXPIRING");
  const [salonId, setSalonId] = useState("");
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [href, setHref] = useState("");
  const [sms, setSms] = useState(false);
  const audience: Audience | null = to === "all" ? { kind: "all" } : to === "plan" ? { kind: "plan", planCode } : to === "state" ? { kind: "state", state } : salonId ? { kind: "salons", ids: [salonId] } : null;
  const key = JSON.stringify(audience);
  const [count, setCount] = useState<{ key: string; salons: number; withPhone: number; label: string } | null>(null);
  const [countErr, setCountErr] = useState("");
  useEffect(() => {
    const a = JSON.parse(key) as Audience | null;
    if (!a) return;
    let live = true;
    adminApi.preview(a).then((r) => { if (live) { setCount({ key, ...r }); setCountErr(""); } }).catch((e) => { if (live) setCountErr(errorText(e)); });
    return () => { live = false; };
  }, [key]);
  const ready = count && count.key === key ? count : null;
  const canSms = me.data?.role === "SUPER_ADMIN";

  const send = () => {
    if (!audience || !ready) return;
    if (!window.confirm(`اعلان «${title}» برای ${faNum(ready.salons)} سالن فرستاده شود؟${sms ? `\nهمراه ${faNum(ready.withPhone)} پیامک (هزینه‌اش از حساب پلتفرم است).` : ""}`)) return;
    void act.run(() => adminApi.announce({ title, body, href, audience, sms }), "اعلان فرستاده شد").then((ok) => { if (ok) { setTitle(""); setBody(""); setSms(false); } });
  };

  return (
    <>
      <PageTitle title="اعلان به مدیران" sub="پیام در زنگوله‌ی مدیر سالن و اعلان گوشی؛ در صورت نیاز پیامک هم" />
      <Card className="p-5">
        <FormGrid>
          <Field label="گیرنده‌ها"><select className={fieldCls} value={to} onChange={(e) => setTo(e.target.value as typeof to)}><option value="all">همه‌ی سالن‌ها</option><option value="plan">سالن‌های یک پلن</option><option value="state">بر اساس وضعیت اشتراک</option><option value="salon">یک سالن</option></select></Field>
          {to === "plan" && <Field label="پلن"><select className={fieldCls} value={planCode} onChange={(e) => setPlanCode(e.target.value)}>{plans.data?.map((p) => <option key={p.code} value={p.code}>{p.title}</option>)}</select></Field>}
          {to === "state" && <Field label="وضعیت"><select className={fieldCls} value={state} onChange={(e) => setState(e.target.value as typeof state)}><option value="EXPIRING">رو به پایان (۱۴ روز)</option>{Object.entries(STATE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>}
          {to === "salon" && <Field label="سالن"><select className={fieldCls} value={salonId} onChange={(e) => setSalonId(e.target.value)}><option value="">انتخاب کنید</option>{salons.data?.map((s) => <option key={s.id} value={s.id}>{s.name}{s.owner?.phone ? ` — ${s.owner.phone}` : ""}</option>)}</select></Field>}
          <Field label="عنوان" wide><input className={fieldCls} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="متن" wide hint={`${faNum(body.length)} از ۵۰۰`}><textarea rows={4} className={fieldCls} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Field label="با لمس اعلان باز شود"><select className={fieldCls} value={href} onChange={(e) => setHref(e.target.value)}>{LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          {canSms && <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" className="size-4 accent-[#b4536f]" checked={sms} onChange={(e) => setSms(e.target.checked)} /> پیامک به موبایل مدیر هم برود</label>}
          <div className="form-wide"><Notice note={act.note} />{countErr && <p role="alert" className="text-xs text-danger">{countErr}</p>}</div>
          <FormActions>
            <span className="text-sm text-ink2">{ready ? `${faNum(ready.salons)} گیرنده` : audience ? "در حال شمارش…" : "گیرنده را انتخاب کنید"}</span>
            <Button disabled={act.busy || !ready?.salons || title.trim().length < 2 || body.trim().length < 2} onClick={send}>فرستادن اعلان</Button>
          </FormActions>
        </FormGrid>
      </Card>

      <Card className="mt-5">
        <CardHead title="اعلان‌های فرستاده‌شده" />
        <Loaded q={history}>{(rows) => (
          <ul className="divide-y divide-line">
            {rows.map((a) => (
              <li key={a.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{a.title}</b><span className="text-xs text-ink3">{dayTime(a.createdAt)} · {a.authorName}</span></div>
                <p className="mt-1 text-ink2">{a.body}</p>
                <div className="mt-2 flex flex-wrap gap-2"><Badge>{a.audience}</Badge><Badge tone="sage">خوانده‌شده {faNum(a.read)} از {faNum(a.recipients)}</Badge>{a.sms && <Badge tone={a.smsFailed ? "amber" : "sky"}>پیامک: {faNum(a.smsSent)} رسید{a.smsFailed ? `، ${faNum(a.smsFailed)} ناموفق` : ""}</Badge>}</div>
              </li>
            ))}
            {!rows.length && <li className="p-5 text-sm text-ink3">هنوز اعلانی فرستاده نشده است.</li>}
          </ul>
        )}</Loaded>
      </Card>
    </>
  );
}
