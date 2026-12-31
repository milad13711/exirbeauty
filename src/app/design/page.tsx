"use client";
// Living reference of the foundation: every sample below is the real component the app uses.
import { useEffect, useState } from "react";
import { Cake, Plus } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHead, EmptyState, Field, FormActions, FormGrid, List, ListRow, PageTitle, Stat, TextButton, Toggle, fieldCls, type Tone } from "@/components/ui";
import { Chip, ErrorNote, Modal, Spinner } from "@/components/live/ui";
import { JDate, YearlyDate } from "@/components/JDate";
import { DateField } from "@/components/JalaliCalendar";
import { faDate, fmtMin, todayLocal } from "@/lib/fmt";
import { fa, num, shortToman, toman } from "@/design/format";
import { palette, presets } from "@/lib/theme";
import { JALALI_MONTHS } from "@/lib/jalali";

const COLORS = ["bg", "surface", "surface-2", "petal", "line", "ink", "ink-2", "ink-3", "rose", "rose-deep", "rose-soft", "gold", "sage", "amber", "danger", "sky", "plum"];
const TONES: Tone[] = ["rose", "gold", "sage", "amber", "danger", "sky", "neutral"];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <Card><CardHead title={title} hint={hint} /><div className="space-y-4 px-5 pb-5">{children}</div></Card>;
}
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><p className="mb-1.5 text-xs font-bold text-ink3">{label}</p><div className="flex flex-wrap items-center gap-2">{children}</div></div>
);

/** Try other values on this page; nothing is saved. Permanent changes go in design/foundation.css. */
function Playground() {
  const [color, setColor] = useState("");
  const [radius, setRadius] = useState<number | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const vars: Record<string, string> = { ...(color ? palette(color) : {}), ...(radius === null ? {} : { "--r-control": `${radius}px`, "--r-card": `${radius + 8}px`, "--r-sheet": `${radius + 8}px` }), ...(height === null ? {} : { "--control-h": `${height}px` }) };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    return () => Object.keys(vars).forEach((k) => root.style.removeProperty(k));
  }, [color, radius, height]);
  return (
    <Section title="آزمایش زنده" hint="فقط همین صفحه؛ چیزی ذخیره نمی‌شود">
      <Row label="رنگ اصلی">{presets.map((p) => <button key={p.c} type="button" aria-label={p.n} aria-pressed={color === p.c} onClick={() => setColor(p.c)} className={`size-8 cursor-pointer rounded-full ${color === p.c ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: p.c }} />)}<TextButton tone="muted" onClick={() => setColor("")}>پیش‌فرض</TextButton></Row>
      <label className="flex items-center gap-3 text-sm">گردی گوشه‌ها<input type="range" min={0} max={26} value={radius ?? 14} onChange={(e) => setRadius(+e.target.value)} className="flex-1" /><b>{fa(radius ?? 14)}</b></label>
      <label className="flex items-center gap-3 text-sm">بلندی دکمه و فیلد<input type="range" min={36} max={56} value={height ?? 44} onChange={(e) => setHeight(+e.target.value)} className="flex-1" /><b>{fa(height ?? 44)}</b></label>
    </Section>
  );
}

export default function DesignPage() {
  const [on, setOn] = useState(true);
  const [chip, setChip] = useState(0);
  const [date, setDate] = useState(todayLocal());
  const [birth, setBirth] = useState("");
  const [yearly, setYearly] = useState({ jm: 0, jd: 0 });
  const [modal, setModal] = useState(false);
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <PageTitle title="فاندیشن و کامپوننت‌ها" sub="هر چیزی که اینجا می‌بینید همان است که در برنامه استفاده می‌شود" />
      <Playground />

      <Section title="رنگ‌ها" hint="design/foundation.css">
        <div className="grid grid-cols-4 gap-2">{COLORS.map((c) => <div key={c} className="text-center"><span className="block h-10 rounded-control border border-line" style={{ background: `var(--${c})` }} /><bdi dir="ltr" className="text-[10px] text-ink3">{c}</bdi></div>)}</div>
      </Section>

      <Section title="نوشته">
        <h1 className="text-[22px] font-extrabold">عنوان صفحه</h1>
        <h3 className="text-[15px] font-extrabold">عنوان کارت</h3>
        <p className="text-sm text-ink2">متن معمولی برای توضیح.</p>
        <p className="text-xs text-ink3">متن کم‌اهمیت و راهنما.</p>
      </Section>

      <Section title="اعداد، پول و تاریخ" hint="design/format.ts">
        <dl className="space-y-1 text-sm">
          {([["عدد", num(1470000)], ["مبلغ", toman(1470000)], ["مبلغ کوتاه", `${shortToman(1470000)} · ${shortToman(250000)}`], ["ساعت", fmtMin(615)], ["تاریخ کوتاه", faDate.short(todayLocal())], ["تاریخ کامل", faDate.full(todayLocal())]] as const).map(([l, v]) => <div key={l} className="flex justify-between"><dt className="text-ink3">{l}</dt><dd className="font-num font-bold">{v}</dd></div>)}
        </dl>
      </Section>

      <Section title="دکمه‌ها" hint="اصلی فقط برای کار اصلی صفحه">
        {(["primary", "soft", "ghost"] as const).map((v) => (
          <Row key={v} label={v === "primary" ? "اصلی" : v === "soft" ? "دوم" : "کم‌رنگ"}>
            <Button variant={v}><Plus size={14} />عادی</Button>
            <Button variant={v} size="sm">کوچک</Button>
            <Button variant={v} disabled>غیرفعال</Button>
            <Button variant={v} loading>در حال ثبت</Button>
          </Row>
        ))}
        <Row label="دکمه‌ی متنی (کارهای گاه‌به‌گاه)"><TextButton>+ مشتری جدید</TextButton><TextButton tone="muted">غیرفعال کردن</TextButton><TextButton disabled>غیرفعال</TextButton></Row>
      </Section>

      <Section title="چینش فرم" hint="موبایل یک ستون؛ هرجا جا باشد دو یا سه ستون">
        <FormGrid>
          <Field label="نام"><input className={fieldCls} /></Field>
          <Field label="موبایل"><input className={fieldCls} dir="ltr" /></Field>
          <Field label="دسته"><select className={fieldCls}><option>مو</option><option>ناخن</option></select></Field>
          <Field label="یادداشت" wide><textarea rows={2} className={fieldCls} /></Field>
          <FormActions><Button>ثبت</Button><Button variant="ghost">انصراف</Button></FormActions>
        </FormGrid>
      </Section>

      <Section title="فهرست" hint="ارتفاع ردیف یکسان در همه‌جا">
        <div className="-mx-5">
          <List>
            {[["مریم رضایی", "09121234567", "VIP"], ["سارا احمدی", "09351112233", ""], ["نگار محمدی", "09198887766", "جدید"]].map(([n, p, t]) => <ListRow key={p} lead={<Avatar name={n} />} title={n} sub={<bdi dir="ltr">{p}</bdi>} end={t && <Badge tone="rose">{t}</Badge>} />)}
          </List>
        </div>
      </Section>

      <Section title="فیلدها">
        <Field label="عادی" hint="راهنمای کوتاه زیر فیلد"><input className={fieldCls} placeholder="نام مشتری" /></Field>
        <Field label="خطا" error="شماره موبایل معتبر نیست"><input className={fieldCls} aria-invalid="true" defaultValue="0912" dir="ltr" /></Field>
        <Field label="غیرفعال"><input className={fieldCls} disabled defaultValue="قفل شده" /></Field>
      </Section>

      <Section title="منوی کشویی" hint="همه‌ی منوها خودکار همین ظاهر را دارند (foundation.css)">
        <Field label="عادی"><select className={fieldCls} defaultValue="f"><option value="f">زن</option><option value="m">مرد</option><option value="o">سایر</option></select></Field>
        <Field label="فهرست بلند"><select className={fieldCls}>{JALALI_MONTHS.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Row label="فشرده"><select aria-label="نمونه‌ی فشرده"><option>نقدی</option><option>کارت / کارت‌به‌کارت</option><option disabled>آنلاین</option></select></Row>
        <Field label="غیرفعال"><select className={fieldCls} disabled><option>قفل شده</option></select></Field>
        <Field label="خطا" error="یک گزینه انتخاب کنید"><select className={fieldCls} aria-invalid="true"><option>انتخاب کنید…</option></select></Field>
      </Section>

      <Section title="انتخاب و برچسب">
        <Row label="چیپ">{["روز", "ماه", "انتظار"].map((c, i) => <Chip key={c} active={chip === i} onClick={() => setChip(i)}>{c}</Chip>)}</Row>
        <Row label="کلید"><Toggle on={on} onChange={setOn} label="نمونه" /></Row>
        <Row label="برچسب وضعیت">{TONES.map((t) => <Badge key={t} tone={t}>{t}</Badge>)}</Row>
      </Section>

      <Section title="تقویم و تاریخ" hint="components/DayGrid.tsx">
        <DateField value={date} onChange={setDate} arrows />
        <Field label="تاریخ (باز شدن در پنجره)"><JDate value={birth} onChange={setBirth} years={[1310, 1405]} label="تاریخ تولد" clearable /></Field>
        <Field label="مناسبت سالانه"><YearlyDate jm={yearly.jm} jd={yearly.jd} onChange={(jm, jd) => setYearly({ jm, jd })} /></Field>
      </Section>

      <Section title="حالت‌ها">
        <Spinner />
        <ErrorNote message="ارتباط با سرور برقرار نشد." onRetry={() => {}} />
        <EmptyState icon={<Cake size={16} />}>هنوز چیزی ثبت نشده است.</EmptyState>
        <div className="grid grid-cols-2 gap-3"><Stat label="فروش امروز" value={shortToman(12_500_000)} tone="sage" icon={<Plus size={14} />} /><Stat label="بدهی" value={shortToman(800_000)} tone="amber" /></div>
        <Button variant="ghost" onClick={() => setModal(true)}>نمایش پنجره</Button>
        {modal && <Modal title="نمونه‌ی پنجره" onClose={() => setModal(false)}><p className="text-sm text-ink2">محتوای پنجره.</p><div className="mt-4 flex gap-2"><Button onClick={() => setModal(false)}>تأیید</Button><Button variant="ghost" onClick={() => setModal(false)}>انصراف</Button></div></Modal>}
      </Section>
    </main>
  );
}
