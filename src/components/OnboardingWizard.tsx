"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { CalendarDays, Check, CheckCircle2, Copy, LayoutDashboard, Plus, Share2, Trash2 } from "lucide-react";
import { Button, Card, fieldCls } from "@/components/ui";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import { BASE } from "@/lib/basePath";
import { digits } from "@/lib/validate";
import { fa, num } from "@/lib/fa";

// Name suggestions only — every price is the salon's own decision.
const SUGGEST: { cat: string; names: string[]; min: number }[] = [
  { cat: "مو", min: 60, names: ["کوتاهی", "براشینگ", "رنگ ریشه", "رنگ کامل", "مش و هایلایت", "کراتین", "شینیون"] },
  { cat: "ناخن", min: 60, names: ["مانیکور", "پدیکور", "کاشت ناخن", "ژلیش", "ترمیم ناخن"] },
  { cat: "پوست", min: 60, names: ["فیشیال", "پاکسازی پوست", "میکرودرم"] },
  { cat: "ابرو و مژه", min: 30, names: ["اصلاح ابرو", "لیفت مژه", "اکستنشن مژه", "میکروبلیدینگ"] },
  { cat: "آرایش", min: 90, names: ["میکاپ", "آرایش عروس"] },
];
const CATS = SUGGEST.map((s) => s.cat).concat("سایر");
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];

type Row = { key: string; name: string; cat: string; price: string; min: number };
let seq = 0;
const newRow = (p: Partial<Row> = {}): Row => ({ key: `r${++seq}`, name: "", cat: "مو", price: "", min: 60, ...p });
const toInt = (s: string) => Number(digits(s).replace(/\D/g, "") || NaN);

/** Right after sign-up: the owner types the services they offer with their own prices, then gets their booking link. */
export function OnboardingWizard() {
  const tenant = useQuery(() => crm.tenant(), []);
  const plans = useQuery(crm.plans, []);
  const existing = useQuery(() => crm.services().catch(() => []), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const picked = new Set(rows.map((r) => r.name.trim()));
  const toggle = (cat: string, name: string, min: number) => {
    setErr("");
    if (picked.has(name)) setRows(rows.filter((r) => r.name.trim() !== name));
    else setRows([...rows.filter((r) => r.name.trim() || r.price), newRow({ name, cat, min })]);
  };
  const set = (key: string, p: Partial<Row>) => { setRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r))); setBad((b) => { const n = new Set(b); n.delete(key); return n; }); };

  async function save() {
    setErr("");
    const filled = rows.filter((r) => r.name.trim() || r.price);
    if (!filled.length) return setErr("حداقل یک خدمت با قیمت وارد کنید.");
    const wrong = new Set(filled.filter((r) => r.name.trim().length < 2 || !Number.isFinite(toInt(r.price))).map((r) => r.key));
    setBad(wrong);
    if (wrong.size) return setErr("نام و قیمت خدمت‌های مشخص‌شده را کامل کنید.");
    setBusy(true);
    try {
      const staffIds = (await crm.staff()).map((s) => s.id);
      for (const r of filled) {
        await crm.createService({ category: r.cat, name: r.name.trim(), price: toInt(r.price), durationMin: r.min, staffIds });
      }
      setRows([]);
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErr(errorText(e));
    } finally { setBusy(false); }
  }

  const online = tenant.data?.subscription?.status !== "EXPIRED" && plans.data?.find((p) => p.code === tenant.data?.subscription?.planCode)?.limits.directBooking === true;
  const link = tenant.data ? `${typeof window !== "undefined" ? window.location.origin : ""}${BASE}/s/${tenant.data.slug}` : "";
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} };
  const share = async () => { try { await navigator.share({ title: tenant.data?.name, text: "نوبت آنلاین بگیرید:", url: link }); } catch { copy(); } };

  if (done) return (
    <Card className="mx-auto max-w-lg p-6 text-center shadow-[var(--shadow-pop)] sm:p-8">
      <CheckCircle2 className="mx-auto text-sage" size={52} />
      <h1 className="mt-3 text-xl font-extrabold sm:text-2xl">سالن شما آماده‌ی نوبت‌گیری است</h1>
      {!online ? (
        <>
          <p className="mt-2 text-sm leading-7 text-ink2">از تقویم، اولین نوبت را ثبت کنید.</p>
          <Link href="/calendar" className="press mt-5 inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-[image:var(--grad-rose)] px-4 text-sm font-bold text-white"><CalendarDays size={16} />رفتن به تقویم</Link>
        </>
      ) : (
        <>
      <p className="mt-2 text-sm leading-7 text-ink2">این لینک را در بیو اینستاگرام یا واتس‌اپ بگذارید تا مشتری‌ها خودشان نوبت بگیرند.</p>
      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-surface2 p-2 pr-3">
        <bdi dir="ltr" className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold">{link}</bdi>
        <button onClick={copy} className="press inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-surface px-3 py-2 text-xs font-bold text-rosedeep">{copied ? <><Check size={14} />کپی شد</> : <><Copy size={14} />کپی</>}</button>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Button onClick={share} className="!min-h-11"><Share2 size={16} />اشتراک لینک رزرو</Button>
        <Link href="/calendar" className="press inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-sm font-bold text-ink"><CalendarDays size={16} />رفتن به تقویم</Link>
      </div>
        </>
      )}
      <p className="mt-5 text-xs leading-6 text-ink3">ساعت کاری پیش‌فرض شنبه تا پنجشنبه ۹ تا ۱۹ است؛ از <Link href="/settings" className="font-semibold text-rose">تنظیمات</Link> تغییرش دهید.</p>
      <Link href="/dashboard" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-ink2"><LayoutDashboard size={14} />ورود به داشبورد</Link>
    </Card>
  );

  const count = existing.data?.length ?? 0;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-center text-xl font-extrabold text-ink sm:text-2xl">منوی خدمات خود را بسازید</h1>
      <p className="mb-5 text-center text-[13px] text-ink2">{tenant.data ? `${tenant.data.name} · ` : ""}یک قدم تا اولین نوبت</p>
      <Card className="p-4 shadow-[var(--shadow-pop)] sm:p-6">
        <p className="text-sm leading-7 text-ink2">خدماتی که ارائه می‌دهید را انتخاب کنید و <b className="text-ink">قیمت خودتان</b> را بنویسید. هر چیزی بعداً از «منوی خدمات» قابل تغییر است.</p>
        {count > 0 && <p className="mt-2 rounded-xl bg-sagesoft px-3 py-2 text-xs text-sage">{fa(count)} خدمت از قبل ثبت شده است؛ می‌توانید موارد دیگری اضافه کنید.</p>}

        <div className="mt-4 space-y-3">
          {SUGGEST.map((g) => (
            <div key={g.cat}>
              <p className="mb-1.5 text-[11.5px] font-bold text-ink3">{g.cat}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.names.map((n) => {
                  const on = picked.has(n);
                  return <button key={n} type="button" aria-pressed={on} onClick={() => toggle(g.cat, n, g.min)} className={clsx("press inline-flex min-h-control-sm cursor-pointer items-center gap-1 rounded-full border px-3 text-[13px] font-semibold transition-colors", on ? "border-rose bg-rosesoft text-rosedeep" : "border-line bg-surface text-ink2 hover:border-rose/40")}>{on ? <Check size={13} /> : <Plus size={13} />}{n}</button>;
                })}
              </div>
            </div>
          ))}
        </div>

        {rows.length > 0 && (
          <ul className="mt-5 space-y-2.5">
            {rows.map((r) => (
              <li key={r.key} className={clsx("rounded-2xl border p-3", bad.has(r.key) ? "border-danger bg-dangersoft/40" : "border-line bg-surface2/50")}>
                <div className="flex items-center gap-2">
                  <input aria-label="نام خدمت" value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} placeholder="نام خدمت" className={`${fieldCls} flex-1 font-semibold`} />
                  <button type="button" aria-label="حذف خدمت" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink3 hover:bg-dangersoft hover:text-danger"><Trash2 size={16} /></button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
                  <label className="relative col-span-2 block sm:col-span-1">
                    <span className="sr-only">قیمت (تومان)</span>
                    <input value={r.price && Number.isFinite(toInt(r.price)) ? num(toInt(r.price)) : r.price} onChange={(e) => set(r.key, { price: digits(e.target.value).replace(/\D/g, "") })} inputMode="numeric" placeholder="قیمت شما" className={`${fieldCls} pl-14`} />
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-ink3">تومان</span>
                  </label>
                  <select aria-label="مدت" value={r.min} onChange={(e) => set(r.key, { min: +e.target.value })} className={fieldCls}>{DURATIONS.map((d) => <option key={d} value={d}>{d < 60 ? `${fa(d)} دقیقه` : d % 60 ? `${fa(Math.floor(d / 60))}:${fa(d % 60)} ساعت` : `${fa(d / 60)} ساعت`}</option>)}</select>
                  <select aria-label="دسته" value={r.cat} onChange={(e) => set(r.key, { cat: e.target.value })} className={fieldCls}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setRows([...rows, newRow({ cat: "سایر" })])} className="mt-3 inline-flex min-h-control-sm cursor-pointer items-center gap-1.5 rounded-lg px-1 text-[13px] font-bold text-rose"><Plus size={15} />خدمت دیگری که در لیست نیست</button>

        {err && <p role="alert" className="mt-4 rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
        <div className="mt-5 flex flex-col-reverse items-stretch gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/dashboard" className="py-2 text-center text-sm text-ink3 hover:text-ink">بعداً انجام می‌دهم</Link>
          <Button onClick={save} disabled={busy} className="!min-h-11 sm:min-w-56">{busy ? "در حال ذخیره…" : `ذخیره${rows.filter((r) => r.name.trim()).length ? ` ${fa(rows.filter((r) => r.name.trim()).length)} خدمت` : ""} و ادامه`}</Button>
        </div>
      </Card>
    </div>
  );
}
