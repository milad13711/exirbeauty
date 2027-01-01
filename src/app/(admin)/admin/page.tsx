"use client";
import Link from "next/link";
import { Building2, Coins, Repeat, Activity } from "lucide-react";
import { Card, CardHead, PageTitle, Stat } from "@/components/ui";
import { Loaded, day } from "@/components/live/admin";
import { Bars, monthName } from "@/components/live/Bars";
import { adminApi, type Overview } from "@/lib/adminApi";
import { faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const QUEUE: [keyof Overview["queue"], string, string][] = [
  ["reminders", "یادآوری سررسیدشده", "/admin/reminders"],
  ["tickets", "گفتگوی منتظر پاسخ", "/admin/tickets"],
  ["smsTexts", "متن پیامک منتظر تأیید", "/admin/sms"],
  ["smsPanels", "درخواست پنل اختصاصی پیامک", "/admin/sms"],
  ["smsTransfers", "شارژ پنل منتظر انتقال", "/admin/sms"],
  ["smsNumbers", "درخواست شماره‌ی اختصاصی", "/admin/sms"],
  ["listings", "ثبت‌نام سالن‌یاب منتظر بررسی", "/admin/finder-listings"],
  ["network", "درخواست تازه‌ی شبکه‌ی خدمات", "/admin/network"],
];

export default function AdminHome() {
  const q = useQuery(adminApi.overview, []);
  return (
    <>
      <PageTitle title="نمای کلی" sub="وضعیت امروز پلتفرم اکس بیوتی" />
      <Loaded q={q}>{(o) => {
        const month = o.monthly.at(-1)!;
        const saas = (m: typeof month) => m.subscription + m.sms + m.course + m.listing;
        const waiting = QUEUE.filter(([k]) => o.queue[k] > 0);
        return (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="دریافتی این ماه" value={toman(saas(month))} sub={o.sandbox ? "درگاه آزمایشی است" : undefined} tone="sage" icon={<Coins size={16} />} />
              <Stat label="درآمد ماهانه‌ی اشتراک" value={toman(o.totals.mrr)} sub={`${faNum(o.totals.paying)} سالن پرداخت‌کننده`} tone="gold" icon={<Repeat size={16} />} />
              <Stat label="سالن‌ها" value={faNum(o.totals.salons)} sub={`${faNum(o.newWeek)} ثبت‌نام در ۷ روز اخیر`} tone="rose" icon={<Building2 size={16} />} />
              <Stat label="سالن‌های فعال هفته" value={faNum(o.totals.active7)} sub={`${faNum(o.totals.active30)} در ۳۰ روز (ثبت نوبت)`} tone="sky" icon={<Activity size={16} />} />
            </div>
            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHead title="منتظر اقدام شما" />
                <ul className="divide-y divide-line">
                  {waiting.map(([k, label, href]) => <li key={k}><Link href={href} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-surface2"><span>{label}</span><b className="text-rose">{faNum(o.queue[k])}</b></Link></li>)}
                  {!waiting.length && <li className="p-5 text-sm text-ink3">کاری در صف نیست.</li>}
                </ul>
              </Card>
              <Card>
                <CardHead title="اشتراک‌های رو به پایان" hint="تا ۱۴ روز آینده" action={<Link href="/admin/announcements" className="text-xs font-bold">فرستادن یادآوری</Link>} />
                <ul className="divide-y divide-line">
                  {o.expiringSoon.slice(0, 8).map((s) => <li key={s.id}><Link href={`/admin/tenants/${s.id}`} className="flex justify-between gap-3 px-5 py-3 text-sm hover:bg-surface2"><b className="truncate">{s.name}</b><span className="shrink-0 text-xs text-ink3">{s.plan} · {day(s.expiresAt)}</span></Link></li>)}
                  {!o.expiringSoon.length && <li className="p-5 text-sm text-ink3">اشتراکی رو به پایان نیست.</li>}
                </ul>
              </Card>
              <Card className="p-5">
                <CardHead title="دریافتی شش ماه اخیر" action={<Link href="/admin/reports" className="text-xs font-bold">گزارش کامل</Link>} />
                <Bars rows={o.monthly.map((m) => ({ label: monthName(m.month), value: saas(m), text: toman(saas(m)) }))} />
              </Card>
              <Card className="p-5">
                <CardHead title="ثبت‌نام سالن‌ها" />
                <Bars rows={o.monthly.map((m) => ({ label: monthName(m.month), value: m.signups, text: faNum(m.signups) }))} />
              </Card>
            </div>
          </>
        );
      }}</Loaded>
    </>
  );
}
