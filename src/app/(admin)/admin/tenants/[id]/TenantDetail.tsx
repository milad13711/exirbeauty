"use client";
import Link from "next/link";
import { useState } from "react";
import { Card, CardHead, Badge, Button, Field, FormActions, FormGrid, PageTitle, Stat, Tabs, TextButton, Toggle, fieldCls } from "@/components/ui";
import { Modal } from "@/components/live/ui";
import { Loaded, Notice, StateBadge, day, dayTime, useAction } from "@/components/live/admin";
import { JDate } from "@/components/JDate";
import { RemindButton } from "@/components/live/ReminderForm";
import { adminApi, type SalonDetail } from "@/lib/adminApi";
import { crm } from "@/lib/crmApi";
import { addDays, faNum, todayLocal, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { digits } from "@/lib/validate";
import { AUDIT_LABEL, PAY_STATUS, SOURCE_LABEL } from "../../labels";

type Act = ReturnType<typeof useAction>;
const tehranDay = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date(iso)) : "");

function Subscription({ d, act }: { d: SalonDetail; act: Act }) {
  const plans = useQuery(crm.plans, []);
  const [plan, setPlan] = useState(d.subscription?.planCode ?? "free");
  const [status, setStatus] = useState<"ACTIVE" | "TRIAL" | "CANCELED">(d.subscription?.status === "TRIAL" ? "TRIAL" : d.subscription?.status === "CANCELED" ? "CANCELED" : "ACTIVE");
  const [until, setUntil] = useState(tehranDay(d.subscription?.expiresAt ?? null));
  const today = todayLocal();
  // Extending counts from the current end date when it is still ahead, otherwise from today.
  const extend = (n: number) => setUntil(addDays(until > today ? until : today, n));
  const year = Number(new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric" }).format(new Date()).replace(/\D/g, ""));
  const save = () => {
    const name = plans.data?.find((p) => p.code === plan)?.title ?? plan;
    if (!window.confirm(`اشتراک «${d.name}»: پلن ${name}${status === "CANCELED" ? " (لغو)" : ""}. ذخیره شود؟`)) return;
    void act.run(() => adminApi.setSubscription(d.id, { planCode: plan, status, expiresOn: until || null }), "اشتراک به‌روز شد");
  };
  return (
    <Card className="p-5">
      <CardHead title="اشتراک" hint={d.subscription ? `شروع: ${day(d.subscription.startedAt)} · پایان: ${d.subscription.expiresAt ? day(d.subscription.expiresAt) : "بدون تاریخ پایان"}` : "بدون اشتراک"} />
      <FormGrid>
        <Field label="پلن"><select className={fieldCls} value={plan} onChange={(e) => setPlan(e.target.value)}>{plans.data?.map((p) => <option key={p.code} value={p.code}>{p.title}</option>)}</select></Field>
        <Field label="وضعیت"><select className={fieldCls} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="ACTIVE">فعال</option><option value="TRIAL">آزمایشی</option><option value="CANCELED">لغوشده (بخش‌ها بسته می‌شوند)</option></select></Field>
        <Field label="آخرین روز اشتراک" hint={until ? undefined : "خالی = بدون تاریخ پایان"}><JDate value={until} onChange={setUntil} label="تاریخ پایان" years={[year - 1, year + 5]} clearable /></Field>
        <div className="flex flex-wrap items-end gap-x-3">
          {[[7, "+۷ روز"], [30, "+۱ ماه"], [90, "+۳ ماه"], [365, "+۱ سال"]].map(([n, l]) => <TextButton key={n} onClick={() => extend(Number(n))}>{l}</TextButton>)}
        </div>
        <FormActions><Button disabled={act.busy || !plans.data} onClick={save}>ذخیره‌ی اشتراک</Button></FormActions>
      </FormGrid>
    </Card>
  );
}

function Users({ d, act }: { d: SalonDetail; act: Act }) {
  const [edit, setEdit] = useState<SalonDetail["users"][number] | null>(null);
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  return (
    <Card>
      <CardHead title="کاربران سالن" hint="مالک و پرسنلی که حساب ورود دارند" />
      <ul className="divide-y divide-line">
        {d.users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <span className="min-w-0 flex-1 basis-40"><b className="block truncate">{u.name}</b><span className="text-xs text-ink3">{u.role === "OWNER" ? "مالک" : "پرسنل"} · <bdi dir="ltr">{u.phone ?? "—"}</bdi></span></span>
            <TextButton onClick={() => { setEdit(u); setName(u.name); setPhone(u.phone ?? ""); }}>ویرایش</TextButton>
            <Toggle on={u.active} label={`فعال بودن حساب ${u.name}`} onChange={(v) => { if (v || window.confirm(`ورود «${u.name}» بسته شود؟`)) void act.run(() => adminApi.editUser(d.id, u.id, { active: v }), v ? "حساب فعال شد" : "حساب غیرفعال شد"); }} />
          </li>
        ))}
        {!d.users.length && <li className="p-5 text-sm text-ink3">این سالن هنوز کاربری ندارد.</li>}
      </ul>
      {edit && (
        <Modal title="ویرایش کاربر" onClose={() => setEdit(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const p = digits(phone).trim(); if (p !== (edit.phone ?? "") && !window.confirm("با تغییر موبایل، کد ورود به شماره‌ی تازه می‌رود. مطمئن‌اید صاحب حساب همین را خواسته است؟")) return; void act.run(() => adminApi.editUser(d.id, edit.id, { name, ...(p !== (edit.phone ?? "") ? { phone: p } : {}) })).then((ok) => { if (ok) setEdit(null); }); }}>
            <Field label="نام"><input className={fieldCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="موبایل ورود"><input dir="ltr" inputMode="tel" className={fieldCls} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Notice note={act.note?.ok ? null : act.note} />
            <Button type="submit" disabled={act.busy}>ذخیره</Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}

function Modules({ d, act }: { d: SalonDetail; act: Act }) {
  return (
    <Card>
      <CardHead title="ماژول‌ها" hint="ماژول‌های پلن خودکار فعال‌اند؛ بقیه را می‌توانید رایگان و موقت به سالن بدهید" />
      <ul className="divide-y divide-line">
        {d.modules.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
            <span className="min-w-0"><b>{m.name}</b>{!m.enabled && <Badge tone="danger" className="mr-2">خاموش سراسری</Badge>}</span>
            <span className="flex shrink-0 items-center gap-3">
              {m.source && <Badge tone={m.source === "addon" ? "gold" : "sage"}>{SOURCE_LABEL[m.source] ?? m.source}</Badge>}
              {m.source === "addon" ? <TextButton tone="muted" onClick={() => { if (window.confirm(`«${m.name}» پس گرفته شود؟`)) void act.run(() => adminApi.revokeModule(d.id, m.id), "ماژول پس گرفته شد"); }}>پس گرفتن</TextButton>
                : !m.source && m.purchasable && <select aria-label={`دادن ${m.name}`} value="" onChange={(e) => { const n = Number(e.target.value); if (n && window.confirm(`«${m.name}» برای ${faNum(n)} ماه رایگان داده شود؟`)) void act.run(() => adminApi.grantModule(d.id, m.id, n), "ماژول به سالن داده شد"); }} className={`${fieldCls} !min-h-control-sm !w-28 !py-1 !text-xs`}><option value="">دادن…</option><option value="1">۱ ماه</option><option value="3">۳ ماه</option><option value="12">۱۲ ماه</option></select>}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Money({ d, act }: { d: SalonDetail; act: Act }) {
  const [delta, setDelta] = useState(""); const [note, setNote] = useState("");
  const n = Math.round(Number(digits(delta).replace(/[,٬]/g, "")) || 0);
  return (
    <>
      <Card className="p-5">
        <CardHead title="اعتبار پیامک" hint={`موجودی: ${toman(d.sms.balance)}${d.sms.panelStatus === "ACTIVE" ? " · پنل اختصاصی فعال" : d.sms.panelStatus === "REQUESTED" ? " · منتظر پنل اختصاصی" : ""}`} />
        <FormGrid>
          <Field label="افزایش (مثبت) یا کسر (منفی)، تومان"><input dir="ltr" className={fieldCls} value={delta} onChange={(e) => setDelta(e.target.value)} /></Field>
          <Field label="دلیل"><input className={fieldCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <FormActions><Button disabled={act.busy || !n || !note.trim()} onClick={() => { if (window.confirm(`اعتبار «${d.name}» ${toman(Math.abs(n))} ${n > 0 ? "افزایش" : "کاهش"} یابد؟`)) void act.run(() => crm.adminSmsAdjust({ tenantId: d.id, delta: n, note: note.trim() }), "اعتبار اصلاح شد").then((ok) => { if (ok) { setDelta(""); setNote(""); } }); }}>اعمال</Button></FormActions>
        </FormGrid>
      </Card>
      <Card>
        <CardHead title="پرداخت‌ها" />
        <ul className="divide-y divide-line">
          {d.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span className="min-w-0 flex-1 basis-48"><b className="block">{p.description}</b><span className="text-xs text-ink3">{dayTime(p.createdAt)}{p.refId ? ` · کد پیگیری ${p.refId}` : ""}</span></span>
              <span>{toman(p.amount)}</span><Badge tone={PAY_STATUS[p.status].tone}>{PAY_STATUS[p.status].label}</Badge>
            </li>
          ))}
          {!d.payments.length && <li className="p-5 text-sm text-ink3">پرداختی ثبت نشده است.</li>}
        </ul>
      </Card>
    </>
  );
}

function Contact({ d, act }: { d: SalonDetail; act: Act }) {
  const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [note, setNote] = useState("");
  return (
    <>
      <Card className="p-5">
        <CardHead title="پیام به مدیر سالن" hint="به‌صورت گفتگوی پشتیبانی باز می‌شود و اعلان می‌رود" />
        <FormGrid>
          <Field label="موضوع" wide><input className={fieldCls} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="متن" wide><textarea rows={3} className={fieldCls} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <FormActions><Button disabled={act.busy || subject.trim().length < 2 || body.trim().length < 2} onClick={() => void act.run(() => adminApi.openTicket({ tenantId: d.id, subject, body }), "پیام فرستاده شد").then((ok) => { if (ok) { setSubject(""); setBody(""); } })}>فرستادن</Button></FormActions>
        </FormGrid>
        {d.tickets.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">{d.tickets.map((t) => <li key={t.id} className="py-2.5 text-sm"><Link href={`/admin/tickets?t=${t.id}`} className="flex justify-between gap-3"><b className="truncate">{t.subject}</b><span className="shrink-0 text-xs text-ink3">{day(t.updatedAt)}</span></Link></li>)}</ul>}
      </Card>
      <Card className="p-5">
        <CardHead title="یادداشت‌های داخلی" hint="فقط تیم پلتفرم می‌بیند" />
        <div className="flex gap-2"><input aria-label="یادداشت تازه" className={fieldCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: تماس گرفته شد، پیگیری هفته‌ی بعد" /><Button variant="soft" disabled={act.busy || !note.trim()} onClick={() => void act.run(() => adminApi.addNote(d.id, note.trim()), "یادداشت ثبت شد").then((ok) => { if (ok) setNote(""); })}>ثبت</Button></div>
        <ul className="mt-3 divide-y divide-line">{d.notes.map((n) => <li key={n.id} className="py-2.5 text-sm"><p>{n.body}</p><span className="text-xs text-ink3">{n.authorName} · {dayTime(n.createdAt)}</span></li>)}</ul>
      </Card>
    </>
  );
}

function Detail({ d, act }: { d: SalonDetail; act: Act }) {
  const [tab, setTab] = useState<"sub" | "users" | "modules" | "money" | "contact" | "log">("sub");
  const [info, setInfo] = useState<{ name: string; city: string } | null>(null);
  const owner = d.users.find((u) => u.role === "OWNER");
  return (
    <>
      <PageTitle title={d.name} sub={[d.city, owner?.name, owner?.phone].filter(Boolean).join(" · ") || "بدون مالک"} actions={<><StateBadge state={d.state} /><TextButton onClick={() => setInfo({ name: d.name, city: d.city })}>ویرایش نام و شهر</TextButton><RemindButton about={{ type: "tenant", id: d.id, label: d.name }} /></>} />
      <p className="mb-3 text-xs text-ink3"><Link href="/admin/tenants" className="font-bold">همه‌ی سالن‌ها</Link> · عضویت از {day(d.createdAt)} · صفحه‌ی رزرو: <a href={`/s/${d.slug}`} target="_blank" rel="noreferrer" dir="ltr" className="font-bold">/s/{d.slug}</a></p>
      <Notice note={act.note} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="مشتریان" value={faNum(d.usage.customers)} />
        <Stat label="نوبت‌ها" value={faNum(d.usage.appointments)} sub={`${faNum(d.usage.appointments30)} مورد در ۳۰ روز اخیر`} />
        <Stat label="فاکتورها" value={faNum(d.usage.invoices)} />
        <Stat label="پرسنل / خدمات" value={`${faNum(d.usage.staff)} / ${faNum(d.usage.services)}`} />
      </div>
      <Tabs className="mt-4" value={tab} onChange={setTab} items={[["sub", "اشتراک"], ["users", "کاربران"], ["modules", "ماژول‌ها"], ["money", "مالی و پیامک"], ["contact", "پیام و یادداشت"], ["log", "سابقه"]]} />
      <div className="space-y-4">
        {tab === "sub" && (
          <>
            <Subscription key={`${d.subscription?.planCode}-${d.subscription?.status}-${d.subscription?.expiresAt}`} d={d} act={act} />
            <Card className="p-5">
              <CardHead title={d.suspended ? "سالن تعلیق است" : "تعلیق سالن"} hint={d.suspended ? "کاربران و مشتریان به بخش‌ها دسترسی ندارند؛ داده‌ها حفظ شده‌اند." : "دسترسی کاربران، صفحه‌ی رزرو و ارسال‌های خودکار موقتاً بسته می‌شود. چیزی پاک نمی‌شود."} />
              <Button variant={d.suspended ? "primary" : "ghost"} className={d.suspended ? "" : "!text-danger"} disabled={act.busy} onClick={() => { if (window.confirm(d.suspended ? `«${d.name}» دوباره فعال شود؟` : `«${d.name}» تعلیق شود؟`)) void act.run(() => adminApi.editSalon(d.id, { suspended: !d.suspended }), d.suspended ? "سالن فعال شد" : "سالن تعلیق شد"); }}>{d.suspended ? "رفع تعلیق" : "تعلیق سالن"}</Button>
            </Card>
          </>
        )}
        {tab === "users" && <Users d={d} act={act} />}
        {tab === "modules" && <Modules d={d} act={act} />}
        {tab === "money" && <Money d={d} act={act} />}
        {tab === "contact" && <Contact d={d} act={act} />}
        {tab === "log" && <Card><ul className="divide-y divide-line">{d.history.map((h) => <li key={h.id} className="flex justify-between gap-3 px-5 py-3 text-sm"><span>{AUDIT_LABEL[h.action] ?? h.action}</span><span className="shrink-0 text-xs text-ink3">{dayTime(h.at)}</span></li>)}{!d.history.length && <li className="p-5 text-sm text-ink3">رویدادی ثبت نشده است.</li>}</ul></Card>}
      </div>
      {info && (
        <Modal title="نام و شهر سالن" onClose={() => setInfo(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void act.run(() => adminApi.editSalon(d.id, info)).then((ok) => { if (ok) setInfo(null); }); }}>
            <Field label="نام سالن"><input className={fieldCls} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></Field>
            <Field label="شهر"><input className={fieldCls} value={info.city} onChange={(e) => setInfo({ ...info, city: e.target.value })} /></Field>
            <Button type="submit" disabled={act.busy}>ذخیره</Button>
          </form>
        </Modal>
      )}
    </>
  );
}

export function TenantDetail({ id }: { id: string }) {
  const q = useQuery(() => adminApi.salon(id), [id]);
  const act = useAction(q.reload);
  return <Loaded q={q}>{(d) => <Detail d={d} act={act} />}</Loaded>;
}
