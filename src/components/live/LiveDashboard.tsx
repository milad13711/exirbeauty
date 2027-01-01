"use client";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, BarChart3, CalendarCheck, CalendarDays, CalendarX, Clock, Gift, HandCoins, Percent, Repeat, Scissors, Bolt as Settings, ShoppingBag, TrendingUp, Trophy, UserPlus, Users, Wallet } from "lucide-react";
import { Avatar, Badge, Card, CardHead, Stat, type Tone, EmptyState } from "@/components/ui";
import { ClubBanner, HomeHero, QuickTiles, TodayCard, useToday } from "./Home";
import { LiveGate, canManage, useMe } from "./LiveGate";
import { ErrorNote, Spinner } from "./ui";
import { crm } from "@/lib/crmApi";
import { ApiError, errorText } from "@/lib/api";
import { faDate, faNum, shortToman, todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { useEntitlements } from "@/lib/entitlements";
import { Today } from "./Today";

const STAFF_COLORS = ["#b5476b", "#d9b56f", "#6f9c86", "#6a8fb5"];

/** Area chart of the last 7 days; the oldest day sits on the right, as Persian reads. */
function SalesCard({ week, today, month, delta }: { week: { date: string; revenue: number }[]; today: number; month: number; delta: number | null }) {
  const max = Math.max(1, ...week.map((w) => w.revenue));
  const pts = week.map((w, i) => [300 - (i / Math.max(1, week.length - 1)) * 292 - 4, 90 - (w.revenue / max) * 76] as const);
  const line = pts.map(([x, y], i) => (i ? `L${x} ${y}` : `M${x} ${y}`)).join(" ");
  const last = pts[pts.length - 1];
  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-2 text-[15.5px] font-extrabold"><TrendingUp size={19} className="text-rose" />درآمد ۳۰ روز اخیر</h2>
      <p className="mt-2 text-[30px] font-black leading-10">{faNum(month.toLocaleString("en-US").replace(/,/g, "٬"))} <span className="text-[13px] font-semibold text-ink3">تومان</span></p>
      <p className="text-[12.5px] text-ink2">امروز: <b>{shortToman(today)}</b>{delta !== null && <span className={delta >= 0 ? "mr-2 font-bold text-sage" : "mr-2 font-bold text-danger"}>{delta >= 0 ? "▲" : "▼"} {faNum(Math.abs(delta))}٪ نسبت به هفته‌ی قبل</span>}</p>
      {!week.some((w) => w.revenue > 0) && <p className="mt-3 text-[12.5px] text-ink3">در ۷ روز اخیر فروشی ثبت نشده است.</p>}
      {last && week.some((w) => w.revenue > 0) && (
        <>
          <svg viewBox="0 0 300 96" preserveAspectRatio="none" role="img" aria-label="نمودار فروش ۷ روز اخیر" className="mt-3 h-24 w-full text-rose">
            <path d={`${line} L${last[0]} 96 L${pts[0][0]} 96 Z`} fill="currentColor" opacity=".13" />
            <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
          <div className="mt-1 flex justify-between text-[10.5px] text-ink3">{week.map((w) => <span key={w.date} className={w.date === todayLocal() ? "font-bold text-rosedeep" : ""}>{faDate.weekday(w.date)}</span>)}</div>
        </>
      )}
    </section>
  );
}

function Board() {
  const me = useMe();
  const ent = useEntitlements();
  const today = useToday();
  const q = useQuery(crm.dashboard, []);
  const tiles = [
    { href: "/calendar", label: "نوبت‌دهی", icon: CalendarDays, on: true },
    { href: "/customers", label: "مشتریان", icon: Users, on: true },
    { href: "/reports", label: "گزارش‌ها", icon: BarChart3, on: ent.isActive("reports") },
    { href: "/loyalty", label: "باشگاه مشتریان", icon: Gift, on: ent.isActive("loyalty") },
    { href: "/cashier", label: "صندوق", icon: Wallet, on: ent.isActive("cashier") },
    { href: "/staff", label: "پرسنل", icon: UserPlus, on: true },
    { href: "/services", label: "خدمات", icon: Scissors, on: true },
    { href: "/settings", label: "تنظیمات", icon: Settings, on: true },
  ].filter((t) => t.on).slice(0, 5).concat({ href: "/settings", label: "تنظیمات", icon: Settings, on: true }).filter((t, i, all) => all.findIndex((x) => x.href === t.href) === i);

  const basic = (note?: string) => (
    <div className="space-y-4">
      <HomeHero today={today} />
      <QuickTiles items={tiles} />
      <TodayCard today={today} />
      {note && <p className="text-center text-[12.5px] leading-6 text-ink3">{note}</p>}
    </div>
  );
  if (!canManage(me)) return basic();
  if (q.loading && !q.data) return <Spinner />;
  if (q.error instanceof ApiError && q.error.status === 403) return basic("آمار فروش و درآمد در پلن فعلی شما نیست.");
  if (!q.data) return <ErrorNote message={errorText(q.error)} onRetry={q.reload} />;
  const d = q.data;
  const opps: { icon: typeof Clock; text: string; cta: string; href: string; tone: Tone }[] = [
    d.opportunities.inactiveCustomers ? { icon: AlertTriangle, text: `${faNum(d.opportunities.inactiveCustomers)} مشتری بیش از ۴۵ روز است مراجعه نکرده‌اند`, cta: "دیدن مشتریان", href: "/customers", tone: "danger" as Tone } : null,
    d.opportunities.pendingAppointments ? { icon: CalendarX, text: `${faNum(d.opportunities.pendingAppointments)} نوبت منتظر تأیید شماست`, cta: "بررسی نوبت‌ها", href: "/calendar?pending=1", tone: "amber" as Tone } : null,
    d.load.freeHours > 0 ? { icon: Clock, text: `${faNum(d.load.freeHours)} ساعت ظرفیت خالی برای امروز`, cta: "دیدن تقویم", href: "/calendar", tone: "amber" as Tone } : null,
    d.opportunities.debt > 0 ? { icon: HandCoins, text: `${shortToman(d.opportunities.debt)} تومان بدهی مشتریان وصول نشده`, cta: "دریافت بدهی", href: "/cashier", tone: "danger" as Tone } : null,
  ].filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <>
      <div className="mb-4 space-y-4">
        <HomeHero today={today} />
        <QuickTiles items={tiles} />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <TodayCard today={today} limit={4} />
          <div className="space-y-4">
            <SalesCard week={d.week} today={d.revenue} month={d.month.revenue} delta={d.deltaVsLastWeek} />
            {ent.isActive("loyalty") && <ClubBanner />}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="نوبت‌های امروز" value={faNum(d.appointments.total)} sub={`${faNum(d.appointments.done)} انجام‌شده`} tone="sky" icon={<CalendarCheck size={16} />} />
        <Stat label="مشتری برگشتی" value={faNum(d.customers.returning)} tone="gold" icon={<Repeat size={16} />} />
        <Stat label="ظرفیت خالی" value={`${faNum(d.load.freeHours)} ساعت`} sub={`${faNum(d.load.pct)}٪ پُر`} tone="amber" icon={<Clock size={16} />} />
        <Stat label="فروش محصول" value={shortToman(d.products)} tone="rose" icon={<ShoppingBag size={16} />} />
        <Stat label="مشتری جدید" value={faNum(d.customers.new)} tone="sage" icon={<UserPlus size={16} />} />
        <Stat label="کمیسیون امروز" value={shortToman(d.commission)} tone="neutral" icon={<Percent size={16} />} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHead title="فرصت‌های امروز" hint="کارهایی که همین حالا به درآمد سالن اضافه می‌کنند" />
          <ul className="divide-y divide-line">
            {opps.map((o) => {
              const Icon = o.icon;
              return (
                <li key={o.text} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
                  <Badge tone={o.tone} className="size-9 justify-center !rounded-xl !p-0"><Icon size={17} /></Badge>
                  <p className="min-w-0 flex-1 basis-40 text-sm text-ink">{o.text}</p>
                  <Link href={o.href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-rose hover:text-rosedeep">{o.cta} <ArrowLeft size={14} /></Link>
                </li>
              );
            })}
            {!opps.length && <li><EmptyState>همه‌چیز رو به راه است؛ فرصت فوری‌ای وجود ندارد.</EmptyState></li>}
          </ul>
        </Card>

        <Card>
          <CardHead title="برترین‌های ۳۰ روز اخیر" action={<Trophy size={18} className="text-gold" />} />
          <ul className="px-5 pb-4">
            {d.topStaff.map((s, i) => (
              <li key={s.staffId} className="flex items-center gap-3 py-2.5">
                <span className="w-4 text-center text-xs font-bold text-ink3">{faNum(i + 1)}</span>
                <Avatar name={s.name} color={STAFF_COLORS[i % STAFF_COLORS.length]} size={34} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.name}</p><p className="text-[11px] text-ink3">کمیسیون {shortToman(s.commission)}</p></div>
                <span className="text-[13px] font-bold text-ink">{shortToman(s.revenue)}</span>
              </li>
            ))}
            {!d.topStaff.length && <li className="py-6 text-center text-sm text-ink3">هنوز فروش خدمتی ثبت نشده است.</li>}
          </ul>
        </Card>

        <Card>
          <CardHead title="کدام خدمت سودآورتر است؟" hint="حاشیه‌ی سود پس از مواد و کمیسیون · سهم از فروش ۳۰ روز" />
          <ul className="space-y-3.5 px-5 pb-5">
            {d.services.map((s) => (
              <li key={s.name}>
                <div className="mb-1 flex justify-between gap-2 text-[13px]"><span className="font-semibold">{s.name}</span><span className="text-ink2">{faNum(s.margin)}٪ سود · {faNum(s.share)}٪ فروش</span></div>
                <div className="h-2 rounded-full bg-surface2"><div className="h-2 rounded-full bg-sage" style={{ width: `${Math.max(3, Math.min(100, s.margin))}%` }} /></div>
              </li>
            ))}
            {!d.services.length && <li className="text-sm text-ink3">هنوز فروش خدمتی ثبت نشده است.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-5 flex flex-wrap items-center gap-4 px-5 py-4">
        <Wallet className="text-gold" />
        <p className="min-w-0 flex-1 basis-56 text-sm text-ink2">درآمد ۳۰ روز اخیر: <b className="text-ink">{shortToman(d.month.revenue)} تومان</b> · سود پس از هزینه‌ها: <b className="text-ink">{shortToman(d.month.net)}</b></p>
        <Link href="/cashier" className="text-[13px] font-semibold text-rose">صندوق ←</Link>
      </Card>
    </>
  );
}

export function LiveDashboard() {
  const { simple } = useEntitlements();
  return <LiveGate>{simple ? <Today /> : <Board />}</LiveGate>;
}
