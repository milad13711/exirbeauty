"use client";
import Link from "next/link";
import { useState } from "react";
import { Download } from "lucide-react";
import { Card, CardHead, DataTable, PageTitle, Stat, TextButton } from "@/components/ui";
import { Chip } from "@/components/live/ui";
import { Loaded, STATE, downloadCsv } from "@/components/live/admin";
import { Bars, monthName } from "@/components/live/Bars";
import { adminApi, type Report, type SalonState } from "@/lib/adminApi";
import { faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { DateField } from "@/components/JalaliCalendar";
import { toJalali } from "@/lib/jalali";
import { PAY_KIND, PAY_TAG } from "../labels";

type Month = Report["monthly"][number];
const total = (m: Month) => m.subscription + m.sms + m.course + m.listing;
const percent = (a: number, b: number) => (b ? `${faNum(Math.round((a / b) * 100))}٪` : "—");

export default function AdminReports() {
  const [months, setMonths] = useState(12);
  const q = useQuery(() => adminApi.report(months), [months]);
  return (
    <>
      <PageTitle title="گزارش‌ها" sub="درآمد، رشد و استفاده‌ی سالن‌ها" />
      <Income />
      <div className="mb-3 flex gap-2">{[3, 6, 12, 24].map((n) => <Chip key={n} active={months === n} onClick={() => setMonths(n)}>{faNum(n)} ماه</Chip>)}</div>
      <Loaded q={q}>{(r) => {
        const sum = (k: keyof Omit<Month, "month">) => r.monthly.reduce((a, m) => a + m[k], 0);
        const csv = () => downloadCsv("monthly-report.csv", ["ماه", "اشتراک و ماژول", "پیامک", "دوره", "سالن‌یاب", "جمع درآمد", "مالیات داخل مبلغ", "فروش فروشگاه", "ثبت‌نام تازه"],
          r.monthly.map((m) => [monthName(m.month), m.subscription, m.sms, m.course, m.listing, total(m), m.vat, m.store, m.signups]));
        return (
          <>
            {r.sandbox && <p className="mb-3 rounded-xl bg-ambersoft p-3 text-sm text-amber">درگاه پرداخت روی حالت آزمایشی است؛ مبلغ‌های زیر پول واقعی نیستند.</p>}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label={`دریافتی ${faNum(months)} ماه`} value={toman(r.monthly.reduce((a, m) => a + total(m), 0))} sub={`مالیات داخل آن: ${toman(sum("vat"))}`} />
              <Stat label="درآمد ماهانه‌ی اشتراک" value={toman(r.totals.mrr)} sub={r.totals.granted ? `اشتراک هدیه‌ی پشتیبانی: ${toman(r.totals.granted)}` : "فقط سالن‌های پرداخت‌کرده"} />
              <Stat label="تبدیل به خریدار" value={percent(r.totals.everPaid, r.totals.salons)} sub={`${faNum(r.totals.everPaid)} از ${faNum(r.totals.salons)} سالن خرید کرده‌اند`} />
              <Stat label="فعالیت ۳۰ روز" value={percent(r.totals.active30, r.totals.salons)} sub={`${faNum(r.totals.active30)} سالن نوبت ثبت کرده‌اند`} />
            </div>
            <Card className="mt-5">
              <CardHead title="ماه به ماه" action={<TextButton onClick={csv}><Download size={15} /> خروجی اکسل</TextButton>} />
              <DataTable rows={[...r.monthly].reverse()} keyOf={(m) => m.month}
                columns={[
                  { head: "ماه", cell: (m) => <b>{monthName(m.month)}</b> },
                  { head: "اشتراک", cell: (m) => toman(m.subscription) },
                  { head: "پیامک", cell: (m) => toman(m.sms) },
                  { head: "دوره و سالن‌یاب", cell: (m) => toman(m.course + m.listing) },
                  { head: "جمع", cell: (m) => <b>{toman(total(m))}</b> },
                  { head: "فروشگاه", cell: (m) => toman(m.store) },
                  { head: "ثبت‌نام", cell: (m) => faNum(m.signups) },
                ]}
                mobile={(m) => <div className="flex justify-between gap-3 px-5 py-3 text-sm"><span><b>{monthName(m.month)}</b><span className="block text-xs text-ink3">{faNum(m.signups)} ثبت‌نام</span></span><b>{toman(total(m))}</b></div>} />
            </Card>
            <div className="mt-5 grid gap-5 lg:grid-cols-3">
              <Card className="p-5"><CardHead title="سالن‌ها بر اساس وضعیت" /><Bars rows={(Object.keys(STATE) as SalonState[]).map((s) => ({ label: STATE[s].label, value: r.states[s], text: faNum(r.states[s]) }))} /></Card>
              <Card className="p-5"><CardHead title="سالن‌های هر پلن" /><Bars rows={r.byPlan.map((p) => ({ label: p.title, value: p.salons, text: faNum(p.salons) }))} /></Card>
              <Card>
                <CardHead title="پرکارترین سالن‌ها" hint="نوبت‌های ۳۰ روز اخیر" />
                <ul className="divide-y divide-line">{r.busiest.map((b) => <li key={b.id}><Link href={`/admin/tenants/${b.id}`} className="flex justify-between gap-3 px-5 py-2.5 text-sm"><span className="truncate">{b.name}</span><b>{faNum(b.appointments)}</b></Link></li>)}{!r.busiest.length && <li className="p-5 text-sm text-ink3">هنوز نوبتی ثبت نشده است.</li>}</ul>
              </Card>
            </div>
          </>
        );
      }}</Loaded>
    </>
  );
}

const tehranDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(d);
const daysAgo = (n: number) => tehranDay(new Date(Date.now() - n * 86_400_000));
/** The first day of the current Jalali month or year. */
function startOf(part: "month" | "year") {
  for (let n = 0; ; n++) {
    const day = daysAgo(n);
    const [y, m, d] = day.split("-").map(Number);
    const j = toJalali(y, m, d);
    if (j.jd === 1 && (part === "month" || j.jm === 1)) return day;
  }
}
const RANGES = [["month", "این ماه"], ["30", "۳۰ روز"], ["90", "۹۰ روز"], ["year", "امسال"]] as const;

/** Any period, split by what was bought and by first-time against loyalty income. */
function Income() {
  const [range, setRange] = useState(() => ({ key: "month" as string, from: startOf("month"), to: daysAgo(0) }));
  const q = useQuery(() => adminApi.income(range.from, range.to), [range.from, range.to]);
  const pick = (key: "month" | "30" | "90" | "year") => setRange({ key, from: key === "month" || key === "year" ? startOf(key) : daysAgo(Number(key) - 1), to: daysAgo(0) });
  return (
    <Card className="mb-5 p-5">
      <CardHead title="درآمد به تفکیک" hint="خرید اول در برابر تمدید و وفاداری، برای هر نوع خرید" />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {RANGES.map(([k, l]) => <Chip key={k} active={range.key === k} onClick={() => pick(k)}>{l}</Chip>)}
        <span className="flex flex-wrap items-center gap-2 text-sm text-ink3">از <DateField value={range.from} onChange={(from) => setRange((r) => ({ ...r, key: "", from }))} /> تا <DateField value={range.to} min={range.from} onChange={(to) => setRange((r) => ({ ...r, key: "", to }))} /></span>
      </div>
      <Loaded q={q}>{(rows) => {
        const add = (f: (x: (typeof rows)[number]) => boolean) => rows.filter(f).reduce((a, x) => a + x.amount, 0);
        const all = add(() => true), first = add((x) => x.tag === "FIRST" && x.kind !== "STORE_ORDER"), loyal = add((x) => !!x.tag && x.tag !== "FIRST" && x.kind !== "STORE_ORDER");
        const kinds = [...new Set(rows.map((x) => x.kind))].sort((a, b) => add((x) => x.kind === b) - add((x) => x.kind === a));
        const tags = Object.keys(PAY_TAG);
        const csv = () => downloadCsv("income.csv", ["نوع", "برچسب", "تعداد", "مبلغ (تومان)", "مالیات داخل مبلغ", "از", "تا"], rows.map((x) => [PAY_KIND[x.kind] ?? x.kind, x.tag ? PAY_TAG[x.tag] : "بدون برچسب", x.count, x.amount, x.vat, range.from, range.to]));
        if (!rows.length) return <p className="text-sm text-ink3">در این بازه دریافتی ثبت نشده است.</p>;
        return (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="کل دریافتی" value={toman(all)} />
              <Stat label="خرید اول" value={toman(first)} sub={percent(first, first + loyal)} />
              <Stat label="تمدید و وفاداری" value={toman(loyal)} sub={percent(loyal, first + loyal)} />
            </div>
            <ul className="mt-3 divide-y divide-line text-sm">
              {kinds.map((k) => (
                <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                  <b className="min-w-0 flex-1">{PAY_KIND[k] ?? k}</b>
                  {tags.filter((t) => rows.some((x) => x.kind === k && x.tag === t)).map((t) => <span key={t} className="text-ink2">{PAY_TAG[t]}: {toman(add((x) => x.kind === k && x.tag === t))} ({faNum(rows.filter((x) => x.kind === k && x.tag === t).reduce((a, x) => a + x.count, 0))})</span>)}
                  <b>{toman(add((x) => x.kind === k))}</b>
                </li>
              ))}
            </ul>
            <TextButton onClick={csv}><Download size={15} /> خروجی اکسل</TextButton>
          </>
        );
      }}</Loaded>
    </Card>
  );
}
