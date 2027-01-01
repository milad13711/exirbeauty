"use client";
import { Picker } from "@/components/Picker";
import { Suspense, useEffect, useState } from "react";
import { useDeepLink } from "@/lib/useDeepLink";
import { useEntitlements } from "@/lib/entitlements";
import { Globe, Plus, Settings2, Scissors } from "lucide-react";
import clsx from "clsx";
import { Badge, Button, Card, Field, PageTitle, fieldCls, type Tone, EmptyState, Tabs } from "@/components/ui";
import { LiveGate, canManage, useMe } from "@/components/live/LiveGate";
import { Chip, ErrorNote, Modal, Spinner } from "@/components/live/ui";
import { SlotPicker, type Slot } from "@/components/live/SlotPicker";
import { crm, type Appt, type ApptStatus, type CalSettings, type CustomerRow, type Service, type WaitEntry } from "@/lib/crmApi";
import { errorText, ApiError } from "@/lib/api";
import { DAY_NAMES, addDays, faDate, faNum, fmtMin, parseTime, timeValue, todayLocal, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { JDate } from "@/components/JDate";
import { DateField, MonthGrid, monthOf, monthRange } from "@/components/JalaliCalendar";
import { QuickCustomer } from "@/components/live/QuickCustomer";
import { StylePicker } from "@/components/StylePicker";
import { BookedLook } from "@/components/live/BookedLook";
import { DayBanner, eventText, useDayEvents } from "@/components/live/Occasions";

const STATUS: Record<ApptStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "در انتظار تأیید", tone: "amber" },
  CONFIRMED: { label: "تأیید شده", tone: "sage" },
  IN_SERVICE: { label: "در حال انجام", tone: "sky" },
  DONE: { label: "انجام شد", tone: "neutral" },
  CANCELED: { label: "لغو شده", tone: "danger" },
  NO_SHOW: { label: "عدم حضور", tone: "danger" },
};

// ───────── new appointment ─────────
const serviceOptions = (list: Service[]) => list.map((s) => ({ value: s.id, label: s.name, group: s.category, hint: `${faNum(s.durationMin)} دقیقه`, end: toman(s.price) }));

function NewAppt({ date, preCustomer, services, onClose, onDone }: { date: string; preCustomer: CustomerRow | null; services: Service[]; onClose: () => void; onDone: () => void }) {
  const [customer, setCustomer] = useState<CustomerRow | null>(preCustomer);
  const [serviceId, setServiceId] = useState("");
  const [day, setDay] = useState(date);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [note, setNote] = useState("");
  const [styleId, setStyleId] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  // A salon without the gallery module simply gets no looks to choose from.
  const looks = useQuery(() => crm.styles().catch(() => []), []);
  const mine = (looks.data ?? []).filter((s) => s.serviceId === serviceId);

  async function save() {
    if (!customer || !serviceId || !slot) return;
    setBusy(true); setErr("");
    try { if (!(await evenOffSchedule((offHours) => crm.createAppt({ customerId: customer.id, serviceId, staffId: slot.staffId, date: day, startMin: slot.startMin, note: note.trim(), styleId: styleId || undefined, offHours })))) return; onDone(); onClose(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal title="نوبت جدید" onClose={onClose} wide>
      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-xs font-bold text-ink2">مشتری</p>
          {customer ? (
            <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-sm"><span><b>{customer.name}</b> <bdi dir="ltr" className="text-xs text-ink3">{customer.phone}</bdi></span><button onClick={() => setCustomer(null)} className="cursor-pointer text-xs font-bold text-rose">تغییر</button></div>
          ) : (
            <QuickCustomer onPick={setCustomer} />
          )}
        </div>
        <div><p className="mb-1.5 text-xs font-bold text-ink2">خدمت</p><Picker label="خدمت" icon={Scissors} value={serviceId} onChange={(v) => { setServiceId(v); setSlot(null); setStyleId(""); }} options={serviceOptions(services.filter((s) => s.active && s.staffIds.length))} empty="خدمتی با متخصص تعریف نشده است." /></div>
        {mine.length > 0 && <div><p className="mb-1.5 text-xs font-bold text-ink2">مدل (اختیاری)</p><StylePicker styles={mine} value={styleId} onChange={(v) => { setStyleId(v); setSlot(null); }} /></div>}
        <div><p className="mb-1.5 text-xs font-bold text-ink2">تاریخ</p><DateField value={day} onChange={(v) => { setDay(v); setSlot(null); }} min={todayLocal()} /></div>
        {serviceId && day && <div><p className="mb-1.5 text-xs font-bold text-ink2">ساعت</p><SlotPicker manual load={() => crm.availability({ serviceId, date: day, styleId: styleId || undefined })} deps={[serviceId, day, styleId]} value={slot} onChange={setSlot} /></div>}
        <Field label="یادداشت (اختیاری)"><input value={note} onChange={(e) => setNote(e.target.value)} className={fieldCls} /></Field>
        {err && <ErrorNote message={err} />}
        <div className="flex gap-2"><Button onClick={save} disabled={busy || !customer || !serviceId || !slot}>{busy ? "در حال ثبت…" : "ثبت نوبت"}</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></div>
      </div>
    </Modal>
  );
}

// ───────── move / book-from-waitlist (same picker) ─────────
/** A closed day or an odd hour is the salon's decision: ask once, then book anyway. False if they said no. */
async function evenOffSchedule(book: (offHours?: boolean) => Promise<unknown>): Promise<boolean> {
  try { await book(); } catch (e) {
    if (!(e instanceof ApiError && e.code === "OFF_SCHEDULE")) throw e;
    if (!window.confirm(`${e.message}.\nبا این حال ثبت شود؟`)) return false;
    await book(true);
  }
  return true;
}

function PlaceModal({ title, serviceId, initialDate, confirmLabel, onSubmit, onClose }: { title: string; serviceId: string; initialDate: string; confirmLabel: string; onSubmit: (day: string, s: Slot, offHours?: boolean) => Promise<void>; onClose: () => void }) {
  const [day, setDay] = useState(initialDate);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function go() { if (!slot) return; setBusy(true); setErr(""); try { if (await evenOffSchedule((offHours) => onSubmit(day, slot, offHours))) onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } }
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="space-y-4">
        <div><p className="mb-1.5 text-xs font-bold text-ink2">تاریخ</p><DateField value={day} onChange={(v) => { setDay(v); setSlot(null); }} min={todayLocal()} /></div>
        <SlotPicker manual load={() => crm.availability({ serviceId, date: day })} deps={[serviceId, day]} value={slot} onChange={setSlot} />
        {err && <ErrorNote message={err} />}
        <div className="flex gap-2"><Button onClick={go} disabled={busy || !slot}>{busy ? "…" : confirmLabel}</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></div>
      </div>
    </Modal>
  );
}

// ───────── settings ─────────
function SettingsModal({ onClose }: { onClose: () => void }) {
  const q = useQuery(() => crm.calSettings(), []);
  const [s, setS] = useState<CalSettings | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const cur = s ?? q.data;
  if (!cur) return <Modal title="تنظیمات تقویم" onClose={onClose}><Spinner /></Modal>;
  const patch = (p: Partial<CalSettings>) => setS({ ...cur, ...p });
  async function save() {
    setBusy(true); setErr("");
    try { await crm.saveCalSettings(cur!); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal title="تنظیمات تقویم و رزرو آنلاین" onClose={onClose} wide>
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-bold text-ink2">ساعت کاری سالن</p>
          <div className="space-y-1.5">
            {cur.hours.map((h, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <label className="flex w-28 cursor-pointer items-center gap-2"><input type="checkbox" checked={h.open} onChange={(e) => patch({ hours: cur.hours.map((x, j) => (j === i ? { ...x, open: e.target.checked } : x)) })} className="size-4 accent-[#b5476b]" />{DAY_NAMES[i]}</label>
                {h.open ? <>
                  <input type="time" aria-label="شروع" value={timeValue(h.start)} onChange={(e) => { const m = parseTime(e.target.value); if (m !== null) patch({ hours: cur.hours.map((x, j) => (j === i ? { ...x, start: m } : x)) }); }} dir="ltr" className={`${fieldCls} !w-32`} />
                  <span className="text-ink3">تا</span>
                  <input type="time" aria-label="پایان" value={timeValue(h.end)} onChange={(e) => { const m = parseTime(e.target.value); if (m !== null) patch({ hours: cur.hours.map((x, j) => (j === i ? { ...x, end: m } : x)) }); }} dir="ltr" className={`${fieldCls} !w-32`} />
                </> : <span className="text-xs text-ink3">تعطیل</span>}
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="فاصله‌ی ساعت‌ها"><select value={cur.stepMin} onChange={(e) => patch({ stepMin: Number(e.target.value) })} className={fieldCls}>{[10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{faNum(m)} دقیقه</option>)}</select></Field>
          <Field label="حداقل پیش‌اطلاع رزرو آنلاین (ساعت)"><input type="number" min={0} max={168} value={cur.leadHours} onChange={(e) => patch({ leadHours: Math.max(0, Math.min(168, Number(e.target.value) || 0)) })} dir="ltr" className={fieldCls} /></Field>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={cur.onlineEnabled} onChange={(e) => patch({ onlineEnabled: e.target.checked })} className="size-4 accent-[#b5476b]" />رزرو آنلاین فعال باشد</label>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={cur.autoConfirm} onChange={(e) => patch({ autoConfirm: e.target.checked })} className="size-4 accent-[#b5476b]" />نوبت‌های آنلاین بدون تأیید دستی ثبت شوند</label>
        {err && <ErrorNote message={err} />}
        <div className="flex gap-2"><Button onClick={save} disabled={busy}>ذخیره</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></div>
      </div>
    </Modal>
  );
}

// ───────── waitlist ─────────
function WaitModal({ services, onClose, onDone }: { services: Service[]; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [serviceId, setServiceId] = useState("");
  const [from, setFrom] = useState(todayLocal()); const [to, setTo] = useState(addDays(todayLocal(), 7)); const [note, setNote] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function save() { setBusy(true); setErr(""); try { await crm.addWait({ name: name.trim(), phone: phone.replace(/\s/g, ""), serviceId, fromDate: from, toDate: to, note: note.trim() }); onDone(); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } }
  return (
    <Modal title="افزودن به لیست انتظار" onClose={onClose}>
      <div className="space-y-3">
        <Field label="نام"><input value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} /></Field>
        <Field label="موبایل"><input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" placeholder="09123456789" style={{ textAlign: "right" }} className={fieldCls} /></Field>
        <div><p className="mb-1.5 text-xs font-bold text-ink2">خدمت</p><Picker label="خدمت" icon={Scissors} value={serviceId} onChange={setServiceId} options={serviceOptions(services.filter((s) => s.active))} /></div>
        <div className="grid grid-cols-2 gap-3"><Field label="از"><JDate value={from} onChange={setFrom} label="از" /></Field><Field label="تا"><JDate value={to} onChange={setTo} label="تا" /></Field></div>
        <Field label="یادداشت"><input value={note} onChange={(e) => setNote(e.target.value)} className={fieldCls} /></Field>
        {err && <ErrorNote message={err} />}
        <div className="flex gap-2"><Button onClick={save} disabled={busy || name.trim().length < 2 || !serviceId}>افزودن</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></div>
      </div>
    </Modal>
  );
}

// ───────── page ─────────
function CalendarPage() {
  const me = useMe();
  const { simple } = useEntitlements();
  const [date, setDate] = useState(todayLocal());
  const [tab, setTab] = useState<"day" | "month" | "wait">("day");
  const [month, setMonth] = useState(() => monthOf(todayLocal()));
  const [staffId, setStaffId] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [modal, setModal] = useState<{ kind: "new" | "move" | "wait" | "waitBook" | "settings"; appt?: Appt; entry?: WaitEntry } | null>(null);
  const [err, setErr] = useState("");
  const [preCustomer, setPreCustomer] = useState<CustomerRow | null>(null);

  const staff = useQuery(() => crm.staff(), []);
  const services = useQuery(() => crm.services(), []);
  const appts = useQuery(() => crm.appointments({ date, staffId: staffId || undefined }), [date, staffId]);
  const wait = useQuery(() => crm.waitlist(), []);
  const range = monthRange(month);
  const events = useDayEvents(range.from, range.to);
  const today = useDayEvents(date, date);
  const goTo = (d: string) => { setDate(d); setMonth(monthOf(d)); };
  const marks: Record<string, string> = {};
  for (const e of events) marks[e.date] = marks[e.date] ? `${marks[e.date]}، ${eventText(e)}` : eventText(e);
  const inMonth = useQuery(() => (tab !== "wait" ? crm.appointments({ ...monthRange(month), staffId: staffId || undefined }) : Promise.resolve([])), [tab === "wait", month.jy, month.jm, staffId, appts.data]);
  const counts: Record<string, number> = {};
  for (const a of inMonth.data ?? []) if (a.status !== "CANCELED") counts[a.date.slice(0, 10)] = (counts[a.date.slice(0, 10)] ?? 0) + 1;

  const [preId, setPreId] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null); // the appointment a notification pointed at
  const [findPending, setFindPending] = useState(0);
  useDeepLink((p) => {
    const appt = p.get("appt"), on = p.get("date");
    if (p.get("tab") === "wait") { setTab("wait"); setModal(null); }
    if (p.get("new")) { setPreCustomer(null); setModal({ kind: "new" }); }
    if (p.get("customer")) setPreId(p.get("customer"));
    if (appt && on) { goTo(on); setTab("day"); setStaffId(""); setModal(null); setOpen(appt); setFocus(appt); }
    if (p.get("pending")) setFindPending((n) => n + 1);
  });
  useEffect(() => {
    if (!findPending) return;
    crm.appointments({ from: todayLocal(), to: addDays(todayLocal(), 90), status: "PENDING" }).then(([first]) => {
      if (!first) return;
      const on = first.date.slice(0, 10);
      setDate(on); setMonth(monthOf(on)); setTab("day"); setStaffId(""); setModal(null); setOpen(first.id); setFocus(first.id);
    }).catch(() => {});
  }, [findPending]);
  const shown = !!focus && (appts.data ?? []).some((a) => a.id === focus);
  useEffect(() => { if (shown) document.getElementById(`appt-${focus}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [shown, focus]);
  useEffect(() => {
    if (!preId) return;
    crm.customer(preId).then((c) => { setPreCustomer({ id: c.id, name: c.name, phone: c.phone, gender: c.gender, tags: c.tags, source: c.source, createdAt: c.createdAt, birthDate: c.birthDate }); setModal({ kind: "new" }); setPreId(null); }).catch(() => {});
  }, [preId]);

  // Which of these appointments already have an invoice; a salon without the cashier simply gets none.
  const apptIds = (appts.data ?? []).map((a) => a.id).join(",");
  const invoices = useQuery(() => (apptIds ? crm.sales({ apptIds }).catch(() => []) : Promise.resolve([])), [apptIds]);
  const saleOf = new Map((invoices.data ?? []).map((s) => [s.apptId, s]));
  // The looks customers asked for, so the artist sees them before confirming.
  const booked = useQuery(() => (apptIds ? crm.bookedStyles(apptIds).catch(() => []) : Promise.resolve([])), [apptIds]);
  const lookOf = new Map((booked.data ?? []).map((b) => [b.appointmentId, b]));
  const act = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); await appts.reload(); } catch (e) { setErr(errorText(e)); } };
  const rows = appts.data ?? [];
  const byStaff = (staff.data ?? []).filter((s) => !staffId || s.id === staffId).map((s) => ({ s, items: rows.filter((a) => a.staffId === s.id) }));
  const pending = rows.filter((a) => a.status === "PENDING").length;

  const actions = (a: Appt) => {
    const out: [string, () => void, "primary" | "ghost"][] = [];
    if (a.status === "PENDING") out.push(["تأیید", () => act(() => crm.confirmAppt(a.id)), "primary"]);
    if (a.status === "CONFIRMED") out.push(["شروع خدمت", () => act(() => crm.setApptStatus(a.id, "IN_SERVICE")), "primary"]);
    if (a.status === "CONFIRMED" || a.status === "IN_SERVICE") out.push(["انجام شد", () => act(() => crm.setApptStatus(a.id, "DONE")), "primary"]);
    if (a.status === "PENDING" || a.status === "CONFIRMED") out.push(["جابه‌جایی", () => setModal({ kind: "move", appt: a }), "ghost"]);
    if (a.status === "CONFIRMED") out.push(["عدم حضور", () => act(() => crm.setApptStatus(a.id, "NO_SHOW")), "ghost"]);
    if (a.status === "PENDING" || a.status === "CONFIRMED" || a.status === "IN_SERVICE") out.push([a.status === "PENDING" ? "رد کردن" : "لغو نوبت", () => { const r = prompt("دلیل (اختیاری):") ; if (r !== null) void act(() => crm.cancelAppt(a.id, r)); }, "ghost"]);
    return out;
  };

  return (
    <>
      <PageTitle title={simple ? "تقویم" : "تقویم و نوبت‌دهی"} sub={pending ? `${faNum(pending)} نوبت منتظر تأیید شماست` : "نوبت‌های روز به تفکیک متخصص"}
        actions={<>{!simple && canManage(me) && <Button variant="ghost" onClick={() => setModal({ kind: "settings" })}><Settings2 size={14} />تنظیمات</Button>}<Button onClick={() => { setPreCustomer(null); setModal({ kind: "new" }); }}><Plus size={14} />نوبت جدید</Button></>} />

      <Tabs items={[["day", "روز"], ["month", "ماه"], ...(simple ? [] : [["wait", `انتظار (${faNum(wait.data?.length ?? 0)})`] as const])] as const} value={tab} onChange={(k) => { if (k === "month") setMonth(monthOf(date)); setTab(k); }} />

      {err && <div className="mb-3"><ErrorNote message={err} /></div>}

      {/* one specialist has nothing to filter */}
      {tab !== "wait" && (staff.data?.length ?? 0) > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="متخصص">
          <Chip active={!staffId} onClick={() => setStaffId("")}>همه</Chip>
          {staff.data!.map((s) => <Chip key={s.id} active={staffId === s.id} onClick={() => setStaffId(s.id)}>{s.name}</Chip>)}
        </div>
      )}

      {tab === "month" && (
        <Card className="p-3">
          <MonthGrid month={month} onMonth={setMonth} value={date} counts={counts} marks={marks} onPick={(d) => { setDate(d); setTab("day"); }} />
          {inMonth.error && <ErrorNote message={errorText(inMonth.error)} onRetry={inMonth.reload} />}
        </Card>
      )}

      {tab === "day" && (
        <div className="lg:grid lg:grid-cols-[18.5rem_minmax(0,1fr)] lg:items-start lg:gap-5">
          <aside className="sticky top-20 hidden space-y-4 lg:block">
            <Card className="p-3"><MonthGrid month={month} onMonth={setMonth} value={date} counts={counts} marks={marks} onPick={goTo} /></Card>
          </aside>
          <div className="min-w-0">
          <DayBanner events={today} />
          <div className="mb-4"><DateField value={date} onChange={goTo} arrows /></div>

          {appts.error && <ErrorNote message={errorText(appts.error)} onRetry={appts.reload} />}
          {(appts.loading && !appts.data) || (staff.loading && !staff.data) ? <Spinner /> : (
            <div className={clsx("grid gap-4", byStaff.length > 1 && "xl:grid-cols-2 xl:items-start")}>
              {byStaff.map(({ s, items }) => (
                <Card key={s.id}>
                  <div className="flex items-center gap-2 px-5 pt-4 pb-2"><span className="size-2.5 rounded-full" style={{ background: s.color }} /><b className="text-sm">{s.name}</b><span className="text-xs text-ink3">{s.title}</span><span className="mr-auto text-xs text-ink3">{faNum(items.filter((a) => a.status !== "CANCELED").length)} نوبت</span></div>
                  {items.length === 0 ? <p className="px-5 pb-4 text-xs text-ink3">نوبتی ثبت نشده.</p> : (
                    <ul className="divide-y divide-line">
                      {items.map((a) => (
                        <li key={a.id} id={`appt-${a.id}`} className="scroll-mt-24">
                          <button onClick={() => setOpen(open === a.id ? null : a.id)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-right hover:bg-surface2/50">
                            <span className="w-24 shrink-0 text-sm font-bold tabular-nums">{fmtMin(a.startMin)}–{fmtMin(a.startMin + a.durationMin)}</span>
                            <span className="min-w-0 flex-1"><b className={clsx("block truncate text-sm", (a.status === "CANCELED" || a.status === "NO_SHOW") && "line-through opacity-60")}>{a.customerName}</b><span className="text-xs text-ink3">{a.serviceName}{lookOf.has(a.id) && ` · ${lookOf.get(a.id)!.title}`}</span></span>
                            {a.source === "ONLINE" && <span title="رزرو آنلاین" className="text-ink3"><Globe size={14} /></span>}
                            <Badge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Badge>
                          </button>
                          {open === a.id && (
                            <div className="space-y-2.5 bg-surface2/40 px-5 pb-4 pt-1 text-sm">
                              <p className="text-xs text-ink2"><bdi dir="ltr">{a.customerPhone}</bdi>{a.note && ` · ${a.note}`}{a.cancelReason && ` · دلیل لغو: ${a.cancelReason}`}</p>
                              {lookOf.has(a.id) && <BookedLook look={lookOf.get(a.id)!} price={a.price} locked={saleOf.has(a.id) || a.status === "DONE" || a.status === "CANCELED" || a.status === "NO_SHOW"} onChanged={async () => { await appts.reload(); await booked.reload(); }} />}
                              <div className="flex flex-wrap gap-2">
                                {actions(a).map(([l, fn, v]) => <Button key={l} variant={v === "primary" ? "soft" : "ghost"} className={clsx("!min-h-control-sm", l.includes("لغو") || l.includes("رد") ? "!text-danger" : "")} onClick={fn}>{l}</Button>)}
                                {(saleOf.has(a.id) || a.status === "CONFIRMED" || a.status === "IN_SERVICE" || a.status === "DONE") && <a href={saleOf.has(a.id) ? `/cashier?sale=${saleOf.get(a.id)!.id}` : `/cashier?appt=${a.id}`} className="press inline-flex min-h-control-sm items-center rounded-control bg-rosesoft px-3 text-[13px] font-bold text-rosedeep">{saleOf.has(a.id) ? "نمایش فاکتور" : "صدور فاکتور"}</a>}
                                <a href={`/customers/${a.customerId}`} className="press inline-flex min-h-control-sm items-center rounded-control border border-line px-3 text-[13px] font-bold text-ink2">پرونده</a>
                              </div>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              ))}
              {!byStaff.length && <EmptyState>هنوز متخصصی تعریف نشده؛ از بخش «پرسنل» شروع کنید.</EmptyState>}
            </div>
          )}
          </div>
        </div>
      )}

      {tab === "wait" && (
        <Card>
          <div className="flex items-center justify-between px-5 pt-4 pb-2"><b className="text-sm">لیست انتظار</b><Button variant="ghost" className="!min-h-control-sm" onClick={() => setModal({ kind: "wait" })}><Plus size={14} />افزودن</Button></div>
          {wait.error && <div className="px-5 pb-3"><ErrorNote message={errorText(wait.error)} onRetry={wait.reload} /></div>}
          {(wait.data ?? []).length === 0 ? <p className="px-5 pb-5 text-sm text-ink3">کسی در لیست انتظار نیست.</p> : (
            <ul className="divide-y divide-line">
              {wait.data!.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 flex-1"><b>{w.name}</b> <bdi dir="ltr" className="text-xs text-ink3">{w.phone}</bdi><span className="block text-xs text-ink3">{services.data?.find((s) => s.id === w.serviceId)?.name} · {faDate.short(w.fromDate.slice(0, 10))} تا {faDate.short(w.toDate.slice(0, 10))}{w.note && ` · ${w.note}`}</span></span>
                  <Button variant="soft" className="!min-h-control-sm" onClick={() => setModal({ kind: "waitBook", entry: w })}>رزرو</Button>
                  <Button variant="ghost" className="!min-h-control-sm !text-danger" onClick={async () => { try { await crm.cancelWait(w.id); await wait.reload(); } catch (e) { setErr(errorText(e)); } }}>حذف</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {modal?.kind === "new" && services.data && <NewAppt date={date} preCustomer={preCustomer} services={services.data} onClose={() => setModal(null)} onDone={() => { void appts.reload(); }} />}
      {modal?.kind === "move" && modal.appt?.serviceId && <PlaceModal title={`جابه‌جایی نوبت ${modal.appt.customerName}`} serviceId={modal.appt.serviceId} initialDate={modal.appt.date} confirmLabel="جابه‌جا کن" onClose={() => setModal(null)} onSubmit={async (d, s, offHours) => { await crm.moveAppt(modal.appt!.id, { date: d, startMin: s.startMin, staffId: s.staffId, offHours }); setDate(d); await appts.reload(); }} />}
      {modal?.kind === "waitBook" && modal.entry && <PlaceModal title={`رزرو برای ${modal.entry.name}`} serviceId={modal.entry.serviceId} initialDate={modal.entry.fromDate.slice(0, 10) < todayLocal() ? todayLocal() : modal.entry.fromDate.slice(0, 10)} confirmLabel="ثبت نوبت" onClose={() => setModal(null)} onSubmit={async (d, s, offHours) => { await crm.bookFromWait(modal.entry!.id, { staffId: s.staffId, date: d, startMin: s.startMin, offHours }); setDate(d); setTab("day"); await Promise.all([appts.reload(), wait.reload()]); }} />}
      {modal?.kind === "wait" && services.data && <WaitModal services={services.data} onClose={() => setModal(null)} onDone={() => { void wait.reload(); }} />}
      {modal?.kind === "settings" && <SettingsModal onClose={() => setModal(null)} />}
    </>
  );
}

export default function Calendar() {
  return <LiveGate><Suspense fallback={<Spinner />}><CalendarPage /></Suspense></LiveGate>;
}
