"use client";
import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHead, Field, Toggle, fieldCls } from "@/components/ui";
import { ErrorNote, Spinner } from "./ui";
import { crm, type AutoLine, type ManualLine, type SmsAccount, type SmsCustom, type SmsTrigger } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faDate, faNum, ltr, toman } from "@/lib/fmt";
import { saveFile, toUpload } from "@/lib/files";
import { useQuery } from "@/lib/useQuery";

export function Review({ pending, note }: { pending: string | null; note: string }) {
  if (pending) return <p className="mt-2 rounded-xl bg-ambersoft p-2.5 text-xs font-semibold text-amber">در انتظار تأیید پشتیبانی</p>;
  return note ? <p className="mt-2 rounded-xl bg-dangersoft p-2.5 text-xs text-danger">تأیید نشد: {note}</p> : null;
}

export function LinePrefs({ a, onSaved }: { a: SmsAccount; onSaved: () => void }) {
  const [err, setErr] = useState("");
  const panel = a.panel.status === "ACTIVE", event = a.lines.eventAvailable, own = a.panel.dedicatedNumber;
  async function save(p: { autoLine?: AutoLine; manualLine?: ManualLine }) {
    setErr("");
    try { await crm.smsLines(p); onSaved(); } catch (e) { setErr(errorText(e)); }
  }
  return (
    <Card className="space-y-3 p-5">
      <CardHead title="خط ارسال" hint="خط EVENT سریع‌تر تأیید و ارسال می‌شود و به شماره‌های لیست سیاه هم می‌رسد" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="پیام‌های خودکار">
          <select className={fieldCls} value={a.autoLine} onChange={(e) => save({ autoLine: e.target.value as AutoLine })}>
            <option value="VIP">خط شرکت {ltr("VIP")} — {toman(a.lines.vipPrice)}</option>
            {event && <option value="EVENT">خط شرکت {ltr("EVENT")} — {toman(a.lines.eventPrice)}</option>}
            {panel && <option value="PANEL_VIP">پنل خودم · {ltr("VIP")}</option>}
            {panel && event && <option value="PANEL_EVENT">پنل خودم · {ltr("EVENT")}</option>}
            {panel && own && <option value="PANEL_DEDICATED">پنل خودم · {ltr(own)}</option>}
          </select>
        </Field>
        {panel && (
          <Field label="پیام‌های دستی و کمپین (فقط پنل خودم)">
            <select className={fieldCls} value={a.manualLine} onChange={(e) => save({ manualLine: e.target.value as ManualLine })}>
              <option value="VIP">خط اشتراکی {ltr("VIP")}</option>
              {event && <option value="EVENT">خط اشتراکی {ltr("EVENT")}</option>}
              {own && <option value="DEDICATED">{ltr(own)}</option>}
            </select>
          </Field>
        )}
      </div>
      {err && <ErrorNote message={err} />}
    </Card>
  );
}

export function PanelTopup() {
  const pk = useQuery(crm.smsPackages, []);
  const orders = useQuery(crm.smsPanelOrders, []);
  const [err, setErr] = useState("");
  async function buy(id: string) {
    setErr("");
    try { window.location.assign((await crm.smsPanelTopup(id)).paymentUrl); } catch (e) { setErr(errorText(e)); }
  }
  return (
    <Card className="space-y-3 p-5">
      <CardHead title="شارژ پنل اختصاصی" hint="مالیات هنگام پرداخت اضافه می‌شود و پشتیبانی اعتبار را به حساب شما منتقل می‌کند. از خود پنل exirsms هم می‌توانید شارژ کنید." />
      <div className="flex flex-wrap gap-2">{pk.data?.map((p) => <Button key={p.id} variant="ghost" onClick={() => buy(p.id)}>{p.name} · {toman(p.price)}</Button>)}</div>
      {err && <ErrorNote message={err} />}
      {!!orders.data?.length && (
        <ul className="divide-y divide-line text-sm">
          {orders.data.map((o) => <li key={o.id} className="flex items-center justify-between gap-3 py-2"><span className="text-ink2">{faDate.full(o.createdAt.slice(0, 10))} · {toman(o.credit)}</span><Badge tone={o.transferredAt ? "sage" : "amber"}>{o.transferredAt ? "منتقل شد" : "در انتظار انتقال"}</Badge></li>)}
        </ul>
      )}
    </Card>
  );
}

const TRIGGERS: Record<SmsTrigger, { label: string; unit: string }> = {
  AFTER_VISIT: { label: "بعد از مراجعه", unit: "روز بعد" },
  BEFORE_APPT: { label: "پیش از نوبت", unit: "ساعت قبل" },
  INACTIVE: { label: "مشتری غیرفعال", unit: "روز بی‌مراجعه" },
};

function CustomRow({ s, canEdit, reload }: { s: SmsCustom; canEdit: boolean; reload: () => void }) {
  const saved = s.pendingTemplate ?? s.template ?? "";
  const [text, setText] = useState(saved); const [err, setErr] = useState("");
  const run = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); reload(); } catch (e) { setErr(errorText(e)); } };
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">{s.title}<span className="block text-xs font-normal text-ink3">{TRIGGERS[s.trigger].label} · {faNum(s.offset)} {TRIGGERS[s.trigger].unit}{!s.template && " · هنوز فعال نشده"}</span></p>
        <span className="flex items-center gap-2">
          <Toggle on={s.enabled} onChange={(v) => canEdit && run(() => crm.smsCustomPatch(s.id, { enabled: v }))} label={`فعال‌سازی ${s.title}`} />
          {canEdit && <button aria-label={`حذف ${s.title}`} className="icon-btn grid size-9 cursor-pointer place-items-center rounded-full text-danger" onClick={() => run(() => crm.smsCustomDelete(s.id))}><Trash2 size={15} /></button>}
        </span>
      </div>
      <Review pending={s.pendingTemplate} note={s.reviewNote} />
      <textarea className={`${fieldCls} mt-2 min-h-20`} value={text} onChange={(e) => setText(e.target.value)} readOnly={!canEdit} maxLength={500} />
      {canEdit && text.trim() !== saved && <Button className="mt-2" onClick={() => run(() => crm.smsCustomPatch(s.id, { template: text }))}>ارسال برای تأیید</Button>}
      {err && <div className="mt-2"><ErrorNote message={err} /></div>}
    </li>
  );
}

export function CustomScenarios({ canEdit }: { canEdit: boolean }) {
  const list = useQuery(crm.smsCustom, []);
  const [form, setForm] = useState<{ title: string; trigger: SmsTrigger; offset: string; template: string } | null>(null);
  const [err, setErr] = useState("");
  async function add() {
    if (!form) return;
    setErr("");
    try { await crm.smsCustomAdd({ ...form, offset: Math.round(Number(form.offset)) }); setForm(null); list.reload(); } catch (e) { setErr(errorText(e)); }
  }
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardHead title="سناریوهای خودتان" hint="متغیرها: {name} {salon} و برای نوبت {service} {staff} {date} {time}" />
        {canEdit && !form && <button className="flex cursor-pointer items-center gap-1 text-xs font-bold text-rose" onClick={() => setForm({ title: "", trigger: "AFTER_VISIT", offset: "7", template: "" })}><Plus size={14} />سناریوی تازه</button>}
      </div>
      {form && (
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <Field label="نام"><input className={fieldCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="زمان ارسال"><select className={fieldCls} value={form.trigger} onChange={(e) => setForm({ ...form, trigger: e.target.value as SmsTrigger })}>{Object.entries(TRIGGERS).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
          <Field label={TRIGGERS[form.trigger].unit}><input dir="ltr" inputMode="numeric" className={fieldCls} value={form.offset} onChange={(e) => setForm({ ...form, offset: e.target.value })} /></Field>
          <div className="sm:col-span-3"><Field label="متن پیام"><textarea className={`${fieldCls} min-h-20`} value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })} maxLength={500} /></Field></div>
          <div className="flex gap-2 sm:col-span-3"><Button disabled={form.title.trim().length < 2 || !form.template.trim() || !(Number(form.offset) >= 1)} onClick={add}>ارسال برای تأیید</Button><Button variant="ghost" onClick={() => setForm(null)}>انصراف</Button></div>
        </div>
      )}
      {err && <ErrorNote message={err} />}
      {list.data?.length ? <ul className="divide-y divide-line">{list.data.map((s) => <CustomRow key={`${s.id}-${s.template}-${s.pendingTemplate}-${s.enabled}`} s={s} canEdit={canEdit} reload={list.reload} />)}</ul> : !form && <p className="text-xs text-ink3">هنوز سناریویی اضافه نکرده‌اید.</p>}
    </Card>
  );
}

const STEPS = { REQUESTED: "درخواست ثبت شد؛ منتظر پیشنهاد شماره", OFFERED: "شماره را انتخاب و پرداخت کنید", PAID: "فرم و مدارک را بارگذاری کنید", DOCS_SENT: "مدارک دریافت شد؛ در حال بررسی", SUBMITTED: "ارسال‌شده برای سازمان تنظیم مقررات (حدود ۶۰ روز)", ACTIVE: "فعال", REJECTED: "رد شد" } as const;

export function DedicatedNumber() {
  const acc = useQuery(crm.smsAccount, []);
  const q = useQuery(crm.smsNumber, []);
  const [digits, setDigits] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setErr(""); setBusy(true); try { await fn(); await q.reload(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  if (!acc.data || (q.loading && !q.data)) return <Spinner />;
  const r = q.data, panel = acc.data.panel.status === "ACTIVE";
  const open = r && r.status !== "REJECTED" && r.status !== "ACTIVE";
  return (
    <Card className="max-w-xl space-y-3 p-5">
      <CardHead title="شماره‌ی اختصاصی" hint="برای ارسال پیام دلخواه با شماره‌ی خودتان" />
      <p className="text-xs leading-6 text-ink3">ساده‌تر: با خطوط اشتراکی VIP یا EVENT همین حالا ارسال کنید. شماره‌ی اختصاصی پس از تأیید سازمان تنظیم مقررات و معمولاً حدود ۶۰ روز فعال می‌شود.</p>
      {r && <p className="rounded-xl bg-surface2 p-3 text-sm"><b>{STEPS[r.status]}</b>{r.number && r.status !== "OFFERED" && <span className="block">شماره: <span dir="ltr">{r.number}</span></span>}{r.note && <span className="block text-ink3">{r.note}</span>}</p>}
      {!panel && <p className="rounded-xl bg-ambersoft p-3 text-sm text-amber">ابتدا پنل اختصاصی خود را از زبانه‌ی «ارسال دستی» فعال کنید.</p>}
      {panel && !open && (
        <div className="flex items-end gap-2">
          <Field label="چهار رقمی که دوست دارید در شماره باشد"><input dir="ltr" inputMode="numeric" maxLength={4} className={fieldCls} value={digits} onChange={(e) => setDigits(e.target.value)} placeholder="1234" /></Field>
          <Button disabled={busy || !/^\d{4}$/.test(digits)} onClick={() => run(() => crm.smsNumberRequest(digits))}>ثبت درخواست</Button>
        </div>
      )}
      {r?.status === "OFFERED" && (
        <ul className="divide-y divide-line">
          {r.offers.map((o) => <li key={o.number} className="flex items-center justify-between gap-3 py-2 text-sm"><span><b dir="ltr">{o.number}</b><span className="block text-xs text-ink3">{toman(o.price)} + مالیات</span></span><Button disabled={busy} onClick={() => run(async () => { window.location.assign((await crm.smsNumberPay(r.id, o.number)).paymentUrl); })}>انتخاب و پرداخت</Button></li>)}
        </ul>
      )}
      {r?.status === "PAID" && (
        <div className="space-y-3">
          <button className="flex cursor-pointer items-center gap-1.5 text-sm font-bold text-rose" onClick={() => run(async () => { const f = await crm.smsNumberForm(); if (f) saveFile(f); else setErr("فرم هنوز بارگذاری نشده است؛ با پشتیبانی تماس بگیرید."); })}><Download size={15} />دریافت فرم</button>
          <label className="block cursor-pointer rounded-xl border border-dashed border-line p-4 text-center text-sm text-ink2">
            فرم تکمیل‌شده و مدارک صنفی (PDF یا تصویر، هر کدام تا ۲ مگابایت)
            <input type="file" accept=".pdf,.docx,image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(async () => crm.smsNumberDoc(r.id, await toUpload(f))); }} />
          </label>
          <ul className="text-xs text-ink2">{r.docs.map((d) => <li key={d.id}>✓ {d.name}</li>)}</ul>
          <Button disabled={busy || !r.docs.length} onClick={() => run(() => crm.smsNumberSubmit(r.id))}>ارسال مدارک</Button>
        </div>
      )}
      {err && <ErrorNote message={err} />}
    </Card>
  );
}
