"use client";
import { useRef, useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHead, Field, FormActions, PageTitle, TextButton, fieldCls } from "@/components/ui";
import { JDate } from "@/components/JDate";
import { ask } from "@/components/ConfirmHost";
import { LiveGate, canManage, useMe } from "./LiveGate";
import { Chip, ErrorNote, Modal, Spinner } from "./ui";
import { crm, type Staff } from "@/lib/crmApi";
import { people, type Contract, type DocKind, type Occasion, type Profile, type StaffFile } from "@/lib/peopleApi";
import { errorText } from "@/lib/api";
import { faDate, faNum, todayLocal } from "@/lib/fmt";
import { JALALI_MONTHS, ymdToJalali } from "@/lib/jalali";
import { presets } from "@/lib/theme";
import { useQuery } from "@/lib/useQuery";

const DOC: Record<DocKind, string> = { NATIONAL_CARD: "کارت ملی", PHOTO: "عکس پرسنلی", OTHER: "مدرک دیگر" };

/** Shrinks a photo of a document so it stays readable but small. Never crops. */
async function shrink(f: File): Promise<string> {
  const img = await createImageBitmap(f);
  for (const [side, q] of [[1600, 0.85], [1300, 0.75], [1000, 0.7]] as const) {
    const r = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 900_000) return url;
  }
  throw new Error("big");
}

function useRun(reload: () => unknown) {
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await fn(); await reload(); return true; } catch (e) { setErr(errorText(e)); return false; } finally { setBusy(false); } };
  return { err, busy, run, setErr };
}

// ───────── info ─────────
function Info({ file, readOnly, reload }: { file: StaffFile; readOnly: boolean; reload: () => unknown }) {
  const [p, setP] = useState<Profile>(file.profile);
  const [saved, setSaved] = useState(false);
  const { err, busy, run } = useRun(reload);
  const set = (x: Partial<Profile>) => { setP({ ...p, ...x }); setSaved(false); };
  const year = ymdToJalali(todayLocal()).jy;
  return (
    <fieldset disabled={readOnly} className="form-grid">
      <Field label="تاریخ تولد"><JDate value={p.birthDate ?? ""} onChange={(v) => set({ birthDate: v || null })} years={[year - 80, year - 10]} label="تولد" clearable /></Field>
      <Field label="شروع همکاری"><JDate value={p.startDate ?? ""} onChange={(v) => set({ startDate: v || null })} years={[year - 20, year]} label="شروع همکاری" clearable /></Field>
      <Field label="اینستاگرام"><input value={p.instagram} onChange={(e) => set({ instagram: e.target.value })} dir="ltr" placeholder="@username" className={fieldCls} /></Field>
      <Field label="کد ملی"><input value={p.nationalId} onChange={(e) => set({ nationalId: e.target.value })} dir="ltr" inputMode="numeric" maxLength={10} className={fieldCls} /></Field>
      <Field label="تلفن اضطراری"><input value={p.emergencyPhone} onChange={(e) => set({ emergencyPhone: e.target.value })} dir="ltr" inputMode="tel" className={fieldCls} /></Field>
      {err && <div className="form-wide"><ErrorNote message={err} /></div>}
      {!readOnly && <FormActions><Button disabled={busy} onClick={() => void run(() => people.saveProfile(file.staffId, p)).then((ok) => setSaved(ok))}>{saved ? "ذخیره شد ✓" : "ذخیره"}</Button></FormActions>}
    </fieldset>
  );
}

// ───────── documents ─────────
function Documents({ file, readOnly, reload }: { file: StaffFile; readOnly: boolean; reload: () => unknown }) {
  const [kind, setKind] = useState<DocKind>("NATIONAL_CARD");
  const [open, setOpen] = useState<string | null>(null);
  const { err, busy, run, setErr } = useRun(reload);
  async function upload(f: File) {
    let dataUrl = "";
    try { dataUrl = await shrink(f); } catch { return setErr("این فایل تصویر قابل خواندن نیست."); }
    await run(() => people.addDocument(file.staffId, { kind, title: "", dataUrl }));
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-ink3">فقط مدیر سالن و خود شخص این مدارک را می‌بینند.</p>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {file.documents.map((d) => (
          <li key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <FileText size={16} className="text-ink3" /><span className="flex-1">{DOC[d.kind]}<span className="block text-xs text-ink3">{faDate.short(d.createdAt.slice(0, 10))}</span></span>
            <TextButton onClick={() => void run(async () => setOpen((await people.document(d.id)).dataUrl))}>دیدن</TextButton>
            {!readOnly && <button type="button" aria-label="حذف" className="cursor-pointer p-1 text-ink3 hover:text-danger" onClick={async () => (await ask("این مدرک حذف شود؟")) && run(() => people.deleteDocument(d.id))}><Trash2 size={14} /></button>}
          </li>
        ))}
        {!file.documents.length && <li className="px-3 py-3 text-sm text-ink3">مدرکی ثبت نشده است.</li>}
      </ul>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {open && <div><img src={open} alt="مدرک" className="w-full rounded-xl border border-line" /><TextButton onClick={() => setOpen(null)}>بستن تصویر</TextButton></div>}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="نوع مدرک" value={kind} onChange={(e) => setKind(e.target.value as DocKind)} className="min-h-10 rounded-xl border border-line bg-surface px-2.5 text-sm">{(Object.keys(DOC) as DocKind[]).map((k) => <option key={k} value={k}>{DOC[k]}</option>)}</select>
          <label className="cursor-pointer py-2 text-[13px] font-bold text-rose">{busy ? "در حال ارسال…" : "+ افزودن تصویر"}<input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} /></label>
        </div>
      )}
      {err && <ErrorNote message={err} />}
    </div>
  );
}

// ───────── contracts ─────────
function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false), length = useRef(0);
  const at = (e: React.PointerEvent) => { const c = ref.current!, r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)] as const; };
  const ctx = () => { const g = ref.current!.getContext("2d")!; g.lineWidth = 2.5; g.lineCap = "round"; g.strokeStyle = "#1a1a1a"; return g; };
  return (
    <div>
      <canvas ref={ref} width={520} height={180} aria-label="محل امضا" className="w-full touch-none rounded-xl border border-line bg-white"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const g = ctx(); g.beginPath(); g.moveTo(...at(e)); }}
        onPointerMove={(e) => { if (!drawing.current) return; const g = ctx(); g.lineTo(...at(e)); g.stroke(); length.current++; }}
        onPointerUp={() => { drawing.current = false; if (length.current > 8) onChange(ref.current!.toDataURL("image/png")); }} />
      <TextButton onClick={() => { ctx().clearRect(0, 0, 520, 180); length.current = 0; onChange(""); }}>پاک کردن امضا</TextButton>
    </div>
  );
}

function ContractView({ c, canSign, onSigned }: { c: Contract; canSign: boolean; onSigned: () => unknown }) {
  const [name, setName] = useState(""); const [sig, setSig] = useState(""); const [agree, setAgree] = useState(false);
  const { err, busy, run } = useRun(onSigned);
  return (
    <div className="space-y-3">
      <p className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface2 p-3 text-sm leading-7">{c.body}</p>
      <p className="text-xs text-ink3">از طرف سالن: {c.ownerName} · {faDate.full(c.createdAt.slice(0, 10))}</p>
      {c.signedAt ? (
        <div className="rounded-xl border border-line p-3">
          <p className="text-sm font-bold text-sage">امضا شده توسط {c.signedName} · {faDate.full(c.signedAt.slice(0, 10))}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c.signature && <img src={c.signature} alt="امضا" className="mt-2 h-20 rounded-lg bg-white" />}
          <p className="mt-1 break-all text-[11px] text-ink3" dir="ltr">SHA-256: {c.hash}</p>
        </div>
      ) : canSign ? (
        <>
          <Field label="نام و نام خانوادگی"><input value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} /></Field>
          <SignaturePad onChange={setSig} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />متن قرارداد را خواندم و می‌پذیرم.</label>
          {err && <ErrorNote message={err} />}
          <Button disabled={busy || name.trim().length < 3 || !sig || !agree} onClick={() => void run(() => people.sign(c.id, { name: name.trim(), signature: sig, hash: c.hash, agree: true }))}>امضا و ثبت</Button>
        </>
      ) : <p className="text-sm text-amber">منتظر امضای همکار. او باید با شماره‌ی خودش وارد شود و همین صفحه را باز کند.</p>}
    </div>
  );
}

function Contracts({ file, manager, reload }: { file: StaffFile; manager: boolean; reload: () => unknown }) {
  const [shown, setShown] = useState<string | null>(manager ? null : (file.contracts.find((c) => !c.signedAt)?.id ?? null));
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("قرارداد همکاری"); const [body, setBody] = useState("");
  const { err, busy, run } = useRun(reload);
  return (
    <div className="space-y-3">
      {!file.contracts.length && !adding && <p className="text-sm text-ink3">قراردادی ثبت نشده است.</p>}
      {file.contracts.map((c) => (
        <div key={c.id} className="rounded-xl border border-line p-3">
          <div className="flex items-center gap-2">
            <button type="button" aria-expanded={shown === c.id} onClick={() => setShown(shown === c.id ? null : c.id)} className="flex-1 cursor-pointer text-right text-sm font-bold">{c.title}</button>
            <Badge tone={c.signedAt ? "sage" : "amber"}>{c.signedAt ? "امضا شده" : "منتظر امضا"}</Badge>
            {manager && !c.signedAt && <button type="button" aria-label="حذف" className="cursor-pointer p-1 text-ink3 hover:text-danger" onClick={async () => (await ask("این قرارداد حذف شود؟")) && run(() => people.deleteContract(c.id))}><Trash2 size={14} /></button>}
          </div>
          {shown === c.id && <div className="mt-3"><ContractView c={c} canSign={!manager} onSigned={reload} /></div>}
        </div>
      ))}
      {manager && (adding ? (
        <div className="space-y-3">
          <Field label="عنوان"><input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldCls} /></Field>
          <Field label="متن قرارداد"><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className={`${fieldCls} leading-7`} /></Field>
          <p className="text-xs text-ink3">بعد از ثبت، متن قابل تغییر نیست. امضای داخل برنامه «امضای الکترونیک مطمئن» (با گواهی رسمی) نیست.</p>
          <div className="flex gap-2"><Button disabled={busy || title.trim().length < 3 || body.trim().length < 20} onClick={() => void run(() => people.addContract(file.staffId, { title, body })).then((ok) => { if (ok) { setAdding(false); setBody(""); } })}>ارسال برای امضا</Button><Button variant="ghost" onClick={() => setAdding(false)}>انصراف</Button></div>
        </div>
      ) : <TextButton onClick={() => setAdding(true)}>+ قرارداد جدید</TextButton>)}
      {err && <ErrorNote message={err} />}
    </div>
  );
}

function FileBody({ file, manager, reload }: { file: StaffFile; manager: boolean; reload: () => unknown }) {
  const [tab, setTab] = useState<"info" | "docs" | "contracts">(manager ? "info" : "contracts");
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{([["info", "مشخصات"], ["docs", "مدارک"], ["contracts", "قرارداد"]] as const).map(([k, l]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}</div>
      {tab === "info" && <Info file={file} readOnly={!manager} reload={reload} />}
      {tab === "docs" && <Documents file={file} readOnly={!manager} reload={reload} />}
      {tab === "contracts" && <Contracts file={file} manager={manager} reload={reload} />}
    </div>
  );
}

function StaffModal({ staff, onClose }: { staff: Staff; onClose: () => void }) {
  const q = useQuery(() => people.file(staff.id), [staff.id]);
  return (
    <Modal title={`پرونده‌ی ${staff.name}`} onClose={onClose} wide>
      {q.error && <ErrorNote message={errorText(q.error)} onRetry={q.reload} />}
      {q.data ? <FileBody file={q.data} manager reload={q.reload} /> : q.loading && <Spinner />}
    </Modal>
  );
}

// ───────── occasions ─────────
function Occasions() {
  const list = useQuery(() => people.occasions(), []);
  const cfg = useQuery(() => people.config(), []);
  const year = ymdToJalali(todayLocal()).jy;
  const empty = { title: "", jm: 1, jd: 1, yearly: true, color: "", smsOwner: false, smsStaff: false, smsCustomers: false, message: "" };
  const [form, setForm] = useState<typeof empty | null>(null);
  const { err, busy, run } = useRun(() => Promise.all([list.reload(), cfg.reload()]));
  const set = (x: Partial<typeof empty>) => setForm((f) => (f ? { ...f, ...x } : f));
  const save = () => { if (!form) return; const { yearly, ...o } = form; void run(() => people.addOccasion({ ...o, title: o.title.trim(), jy: yearly ? null : year })).then((ok) => ok && setForm(null)); };
  return (
    <div className="space-y-4">
      {cfg.data && (
        <Card className="space-y-2 p-5 text-sm">
          <h3 className="font-bold">پیامک تولد</h3>
          {([["birthdayStaff", "تبریک به خود همکار"], ["birthdayOwner", "خبر تولد همکار و مشتری به مدیر"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={cfg.data![k]} disabled={busy} onChange={(e) => void run(() => people.setConfig({ ...cfg.data!, [k]: e.target.checked }))} />{l}</label>)}
          <a href="/automation" className="block text-xs font-bold text-rose">پیامک تبریک به مشتری در «سناریوهای خودکار» روشن می‌شود ←</a>
        </Card>
      )}
      <Card>
        <CardHead title="مناسبت‌ها" hint="روی تقویم نشان داده می‌شوند و رنگ برنامه در آن روز عوض می‌شود" />
        {list.error && <div className="px-5 pb-3"><ErrorNote message={errorText(list.error)} onRetry={list.reload} /></div>}
        <ul className="divide-y divide-line">
          {(list.data ?? []).map((o: Occasion) => (
            <li key={o.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="size-3 shrink-0 rounded-full border border-line" style={{ background: o.color || "transparent" }} />
              <span className="flex-1"><b>{o.title}</b><span className="block text-xs text-ink3">{faNum(o.jd)} {JALALI_MONTHS[o.jm - 1]}{o.jy ? ` ${faNum(o.jy)}` : " · هر سال"}{[o.smsOwner && "مدیر", o.smsStaff && "پرسنل", o.smsCustomers && "مشتریان"].filter(Boolean).length > 0 && ` · پیامک به ${[o.smsOwner && "مدیر", o.smsStaff && "پرسنل", o.smsCustomers && "مشتریان"].filter(Boolean).join("، ")}`}</span></span>
              <button type="button" aria-label="حذف" className="cursor-pointer p-1 text-ink3 hover:text-danger" onClick={async () => (await ask(`«${o.title}» حذف شود؟`)) && run(() => people.deleteOccasion(o.id))}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
        {form ? (
          <div className="space-y-3 border-t border-line px-5 py-4">
            <Field label="عنوان"><input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="روز مادر، سالگرد سالن…" className={fieldCls} /></Field>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="روز" value={form.jd} onChange={(e) => set({ jd: +e.target.value })} className="min-h-10 rounded-xl border border-line bg-surface px-2 text-sm">{Array.from({ length: form.jm <= 6 ? 31 : 30 }, (_, i) => <option key={i} value={i + 1}>{faNum(i + 1)}</option>)}</select>
              <select aria-label="ماه" value={form.jm} onChange={(e) => set({ jm: +e.target.value, jd: Math.min(form.jd, +e.target.value <= 6 ? 31 : 30) })} className="min-h-10 rounded-xl border border-line bg-surface px-2 text-sm">{JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={form.yearly} onChange={(e) => set({ yearly: e.target.checked })} />هر سال</label>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="رنگ برنامه در این روز">
              <Chip active={!form.color} onClick={() => set({ color: "" })}>بدون تغییر رنگ</Chip>
              {presets.map((p) => <button key={p.c} type="button" aria-label={p.n} aria-pressed={form.color === p.c} onClick={() => set({ color: p.c })} className={`size-8 cursor-pointer rounded-full ${form.color === p.c ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: p.c }} />)}
            </div>
            <div className="flex flex-wrap gap-4 text-sm"><span className="text-ink3">پیامک به:</span>{([["smsOwner", "مدیر"], ["smsStaff", "پرسنل"], ["smsCustomers", "مشتریان"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={form[k]} onChange={(e) => set({ [k]: e.target.checked })} />{l}</label>)}</div>
            {(form.smsOwner || form.smsStaff || form.smsCustomers) && <Field label="متن پیامک (اختیاری)"><textarea value={form.message} onChange={(e) => set({ message: e.target.value })} rows={2} className={fieldCls} /></Field>}
            {form.smsCustomers && <p className="text-xs text-amber">برای هر مشتری از اعتبار پیامک کم می‌شود.</p>}
            <div className="flex gap-2"><Button disabled={busy || form.title.trim().length < 2} onClick={save}>ثبت مناسبت</Button><Button variant="ghost" onClick={() => setForm(null)}>انصراف</Button></div>
          </div>
        ) : <TextButton className="mx-5 mb-4 mt-2" onClick={() => setForm(empty)}>+ مناسبت جدید</TextButton>}
        {err && <div className="px-5 pb-4"><ErrorNote message={err} /></div>}
      </Card>
    </div>
  );
}

// ───────── page ─────────
function Manager() {
  const staff = useQuery(() => crm.staff(), []);
  const [tab, setTab] = useState<"staff" | "occasions">("staff");
  const [open, setOpen] = useState<Staff | null>(null);
  return (
    <>
      <div className="mb-4 flex gap-2">{([["staff", "پرونده‌ی پرسنل"], ["occasions", "مناسبت‌ها"]] as const).map(([k, l]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}</div>
      {tab === "occasions" ? <Occasions /> : (
        <Card>
          {staff.error && <div className="p-5"><ErrorNote message={errorText(staff.error)} onRetry={staff.reload} /></div>}
          {staff.loading && !staff.data ? <Spinner /> : (
            <ul className="divide-y divide-line">{(staff.data ?? []).map((s) => <li key={s.id}><button type="button" onClick={() => setOpen(s)} className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-right text-sm hover:bg-surface2/50"><span><b>{s.name}</b><span className="block text-xs text-ink3">{s.title || "—"}</span></span><span className="text-xs font-bold text-rose">پرونده ←</span></button></li>)}</ul>
          )}
        </Card>
      )}
      {open && <StaffModal staff={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Mine() {
  const q = useQuery(() => people.me(), []);
  if (q.error) return <ErrorNote message={errorText(q.error)} onRetry={q.reload} />;
  if (!q.data) return q.loading ? <Spinner /> : <Card className="p-5 text-sm text-ink3">حساب شما به پرونده‌ی پرسنلی وصل نیست؛ از مدیر سالن بخواهید دسترسی ورود بدهد.</Card>;
  return <Card className="p-5"><FileBody file={q.data} manager={false} reload={q.reload} /></Card>;
}

function Page() {
  const manager = canManage(useMe());
  return (
    <>
      <PageTitle title={manager ? "پرسنل و مناسبت‌ها" : "پرونده‌ی من"} sub={manager ? "مدارک، قرارداد، تولد و مناسبت‌ها" : "مشخصات، مدارک و قرارداد شما"} />
      {manager ? <Manager /> : <Mine />}
    </>
  );
}

export function LivePeople() {
  return <LiveGate><Page /></LiveGate>;
}
