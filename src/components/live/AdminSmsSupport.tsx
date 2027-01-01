"use client";
import { useState } from "react";
import { Badge, Button, Card, CardHead, Field, fieldCls } from "@/components/ui";
import { ErrorNote } from "./ui";
import { crm, type AdminSmsLines, type SmsNumber } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faDate, toman } from "@/lib/fmt";
import { saveFile, toUpload } from "@/lib/files";
import { useQuery } from "@/lib/useQuery";

type Run = (fn: () => Promise<unknown>, reload?: () => void) => Promise<void>;

function Lines({ initial, run }: { initial: AdminSmsLines; run: Run }) {
  const [v, setV] = useState(initial);
  return (
    <Card className="space-y-3 p-5">
      <CardHead title="خطوط اشتراکی" hint="تعرفه = قیمت پایه + درصد. بدون شماره‌ی EVENT، آن خط به سالن‌ها نشان داده نمی‌شود." />
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="شماره‌ی VIP"><input dir="ltr" className={fieldCls} value={v.vipSender} onChange={(e) => setV({ ...v, vipSender: e.target.value })} /></Field>
        <Field label="درصد VIP"><input dir="ltr" inputMode="numeric" className={fieldCls} value={v.vipPct} onChange={(e) => setV({ ...v, vipPct: Number(e.target.value) || 0 })} /></Field>
        <Field label="شماره‌ی EVENT"><input dir="ltr" className={fieldCls} value={v.eventSender} onChange={(e) => setV({ ...v, eventSender: e.target.value })} /></Field>
        <Field label="درصد EVENT"><input dir="ltr" inputMode="numeric" className={fieldCls} value={v.eventPct} onChange={(e) => setV({ ...v, eventPct: Number(e.target.value) || 0 })} /></Field>
        <Field label="واحد اعتبار در exirsms"><select className={fieldCls} value={v.creditUnit} onChange={(e) => setV({ ...v, creditUnit: e.target.value as "toman" | "rial" })}><option value="toman">تومان</option><option value="rial">ریال</option></select></Field>
      </div>
      <Button onClick={() => run(() => crm.adminSmsSaveLines(v))}>ذخیره</Button>
    </Card>
  );
}

function NumberRow({ r, run, reload }: { r: SmsNumber & { salon: string }; run: Run; reload: () => void }) {
  const [offers, setOffers] = useState("");
  const parsed = offers.split("\n").map((l) => l.trim().split(/[\s,]+/)).filter((x) => x[0]).map(([number, price]) => ({ number, price: Number(price) }));
  const status = (s: "SUBMITTED" | "ACTIVE" | "REJECTED") => run(() => crm.adminSmsNumberStatus(r.id, s), reload);
  return (
    <li className="space-y-2 py-3 text-sm">
      <p className="flex flex-wrap items-center gap-2"><b>{r.salon}</b><span>رقم دلخواه: <span dir="ltr">{r.digits}</span></span><Badge>{r.status}</Badge>{r.number && <span dir="ltr">{r.number}</span>}</p>
      {(r.status === "REQUESTED" || r.status === "OFFERED") && (
        <>
          <textarea dir="ltr" className={`${fieldCls} min-h-20`} value={offers} onChange={(e) => setOffers(e.target.value)} placeholder={"هر خط: شماره و قیمت (تومان)\n30001234 2500000"} />
          <Button disabled={!parsed.length || parsed.some((o) => !o.price)} onClick={() => run(() => crm.adminSmsOffers(r.id, parsed), reload)}>ارسال پیشنهاد به سالن</Button>
        </>
      )}
      {!!r.docs.length && <p className="flex flex-wrap gap-3">{r.docs.map((d) => <button key={d.id} className="cursor-pointer text-xs font-bold text-rose underline" onClick={() => run(async () => saveFile(await crm.adminSmsDoc(d.id)))}>{d.name}</button>)}</p>}
      <p className="flex flex-wrap gap-2">
        {r.status === "DOCS_SENT" && <Button variant="ghost" onClick={() => status("SUBMITTED")}>ارسال شد برای سازمان</Button>}
        {(r.status === "SUBMITTED" || r.status === "DOCS_SENT") && <Button variant="ghost" onClick={() => status("ACTIVE")}>تأیید نهایی و فعال‌سازی</Button>}
        {r.status !== "ACTIVE" && r.status !== "REJECTED" && <button className="cursor-pointer text-xs font-bold text-danger" onClick={() => status("REJECTED")}>رد درخواست</button>}
      </p>
    </li>
  );
}

function PanelRow({ p, run, reload }: { p: { tenantId: string; salon: string; phone: string; status: string }; run: Run; reload: () => void }) {
  const [key, setKey] = useState("");
  return (
    <li className="flex flex-wrap items-end gap-2 py-3 text-sm">
      <p className="min-w-0 flex-1 basis-40"><b>{p.salon}</b><span className="block text-xs text-ink3" dir="ltr">{p.phone}</span></p>
      <Badge tone={p.status === "ACTIVE" ? "sage" : "amber"}>{p.status === "ACTIVE" ? "فعال" : "در انتظار"}</Badge>
      <input type="password" autoComplete="off" dir={key ? "ltr" : "rtl"} className={`${fieldCls} !w-56`} value={key} onChange={(e) => setKey(e.target.value)} placeholder="توکن exirsms این سالن" aria-label={`توکن ${p.salon}`} />
      <Button disabled={key.trim().length < 8} onClick={() => run(async () => { await crm.adminSmsPanel(p.tenantId, { action: "activate", apiKey: key.trim() }); setKey(""); }, reload)}>{p.status === "ACTIVE" ? "تعویض توکن" : "فعال‌سازی"}</Button>
      <button className="cursor-pointer text-xs font-bold text-danger" onClick={() => { const note = window.prompt("دلیل رد"); if (note) void run(() => crm.adminSmsPanel(p.tenantId, { action: "reject", note }), reload); }}>رد</button>
    </li>
  );
}

export function AdminSmsSupport() {
  const reviews = useQuery(crm.adminSmsReviews, []);
  const panels = useQuery(crm.adminSmsPanels, []);
  const numbers = useQuery(crm.adminSmsNumbers, []);
  const lines = useQuery(crm.adminSmsLines, []);
  const [err, setErr] = useState("");
  const run: Run = async (fn, reload) => { setErr(""); try { await fn(); reload?.(); } catch (e) { setErr(errorText(e)); } };
  const empty = <p className="text-xs text-ink3">موردی نیست.</p>;
  return (
    <div className="mb-5 space-y-5">
      {err && <ErrorNote message={err} />}
      <Card className="p-5">
        <CardHead title="متن‌های در انتظار تأیید" />
        {reviews.data?.length ? (
          <ul className="divide-y divide-line">
            {reviews.data.map((r) => (
              <li key={r.id} className="space-y-2 py-3 text-sm">
                <p><b>{r.salon}</b> · {r.title}</p>
                {r.current && <p className="text-xs leading-6 text-ink3">فعلی: {r.current}</p>}
                <p className="whitespace-pre-wrap rounded-xl bg-surface2 p-3 leading-7">{r.pending}</p>
                <p className="flex gap-2">
                  <Button onClick={() => run(() => crm.adminSmsReview({ id: r.id, approve: true, expected: r.pending }), reviews.reload)}>تأیید</Button>
                  <Button variant="ghost" onClick={() => { const note = window.prompt("دلیل رد"); if (note !== null) void run(() => crm.adminSmsReview({ id: r.id, approve: false, expected: r.pending, note }), reviews.reload); }}>رد</Button>
                </p>
              </li>
            ))}
          </ul>
        ) : empty}
      </Card>
      <Card className="p-5">
        <CardHead title="پنل‌های اختصاصی" hint="توکن رمزشده ذخیره می‌شود و دیگر نمایش داده نمی‌شود." />
        {panels.data?.panels.length ? <ul className="divide-y divide-line">{panels.data.panels.map((p) => <PanelRow key={p.tenantId} p={p} run={run} reload={panels.reload} />)}</ul> : empty}
      </Card>
      <Card className="p-5">
        <CardHead title="اعتبارهای خریداری‌شده برای انتقال" />
        {panels.data?.orders.length ? (
          <ul className="divide-y divide-line">
            {panels.data.orders.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span><b>{o.salon}</b><span className="block text-xs text-ink3">{faDate.full(o.createdAt.slice(0, 10))} · پرداخت {toman(o.paid)}</span></span><span>انتقال: <b>{toman(o.credit)}</b></span><Button onClick={() => run(() => crm.adminSmsTransferred(o.id), panels.reload)}>منتقل کردم</Button></li>)}
          </ul>
        ) : empty}
      </Card>
      <Card className="p-5">
        <CardHead title="درخواست‌های شماره‌ی اختصاصی" />
        <label className="mb-2 inline-block cursor-pointer text-xs font-bold text-rose underline">
          بارگذاری فرم خام (PDF یا Word)
          <input type="file" accept=".pdf,.docx" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(async () => crm.adminSmsSaveForm(await toUpload(f))); }} />
        </label>
        {numbers.data?.length ? <ul className="divide-y divide-line">{numbers.data.map((r) => <NumberRow key={`${r.id}-${r.status}`} r={r} run={run} reload={numbers.reload} />)}</ul> : empty}
      </Card>
      {lines.data && <Lines initial={lines.data} run={run} />}
    </div>
  );
}
