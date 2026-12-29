"use client";
import Link from "next/link";
import { CalendarDays, ChevronLeft, Gift, Plus, type LucideIcon } from "lucide-react";
import { Avatar, Badge, type Tone } from "@/components/ui";
import { ErrorNote, Spinner } from "./ui";
import { useMe } from "./LiveGate";
import { crm, type ApptStatus } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faDate, faNum, fmtMin, greeting, todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

// The home screen's shared pieces, used by every plan: welcome block, shortcut tiles, today's list.
const STATUS: Record<ApptStatus, [string, Tone]> = { PENDING: ["منتظر تأیید", "amber"], CONFIRMED: ["تأیید شده", "sage"], IN_SERVICE: ["در حال انجام", "rose"], DONE: ["انجام شد", "neutral"], CANCELED: ["لغو شد", "danger"], NO_SHOW: ["نیامد", "danger"] };

export function useToday() {
  const date = todayLocal();
  const q = useQuery(() => crm.appointments({ date }), [date]);
  return { q, date, list: (q.data ?? []).filter((a) => a.status !== "CANCELED").sort((a, b) => a.startMin - b.startMin) };
}
type TodayData = ReturnType<typeof useToday>;

export function HomeHero({ today: { q, date, list } }: { today: TodayData }) {
  const me = useMe();
  return (
    <section>
      <p className="text-[15px] text-ink2">{greeting()}{me?.name ? `، ${me.name}` : ""} 👋</p>
      <h1 className="mt-1 text-[30px] leading-[1.6] md:text-[40px]">
        <span className="font-light">امروزِ سالن</span><br />
        <b className="font-extrabold">در یک نگـــاه</b>
      </h1>
      {/* the two edges behind the card say «there is more» */}
      <div className="relative mt-5 pt-3">
        <span aria-hidden className="absolute inset-x-8 top-0 h-10 rounded-t-[28px] bg-surface/40" />
        <span aria-hidden className="absolute inset-x-4 top-1.5 h-10 rounded-t-[28px] bg-surface/60" />
        <div className="holo relative flex flex-col gap-5 p-6 md:flex-row md:items-end md:justify-between md:p-8">
          <Link href="/calendar" className="press block">
            <span className="text-[13px] text-ink2">{faDate.full(date)}</span>
            {q.data && !list.length
              ? <b className="mt-2 block text-[24px] font-light leading-10">هنوز نوبتی ثبت نشده</b>
              : <span className="mt-2 flex items-end gap-2"><b className="numeral text-[72px]">{q.data ? faNum(list.length) : "…"}</b><span className="pb-2 text-[15px] text-ink2">نوبت امروز</span></span>}
          </Link>
          <div className="flex gap-2">
            <Link href="/calendar?new=1" className="press btn-primary inline-flex min-h-control flex-1 items-center justify-center gap-2 rounded-full px-7 text-[15px] font-bold md:flex-none"><Plus size={19} />نوبت جدید</Link>
            <Link href="/calendar" aria-label="تقویم" className="press icon-btn grid size-[var(--control-h)] shrink-0 place-items-center rounded-full"><CalendarDays size={21} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export type TileItem = { href: string; label: string; icon: LucideIcon };
export function QuickTiles({ items }: { items: TileItem[] }) {
  return (
    <nav aria-label="دسترسی سریع">
      <ul className="grid grid-cols-3 gap-2.5 md:grid-cols-6">
        {items.map((i) => (
          <li key={i.href}><Link href={i.href} className="tile press flex min-h-24 flex-col items-center justify-center gap-2 px-2 py-3 text-center text-[12.5px] font-bold">
            <span className="grid size-11 place-items-center rounded-full bg-surface shadow-[var(--shadow-card)]"><i.icon size={22} /></span>{i.label}
          </Link></li>
        ))}
      </ul>
    </nav>
  );
}

export function TodayCard({ today: { q, list }, limit }: { today: TodayData; limit?: number }) {
  const rows = limit ? list.slice(0, limit) : list;
  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
        <h2 className="flex items-center gap-2 text-[15.5px] font-extrabold">نوبت‌های امروز</h2>
        <Link href="/calendar" className="press inline-flex min-h-9 items-center btn-glass min-h-9 gap-1 rounded-full px-4 text-[12.5px] font-medium">مشاهده همه<ChevronLeft size={14} /></Link>
      </div>
      {q.loading && !q.data ? <Spinner /> : !q.data ? <ErrorNote message={errorText(q.error)} onRetry={q.reload} /> : !rows.length ? (
        <p className="py-8 text-center text-[13px] text-ink3">امروز هنوز نوبتی ثبت نشده است.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id}><Link href="/calendar" className="press flex min-h-row items-center gap-3 py-2.5">
              <b className="font-num w-16 shrink-0 border-l border-line py-2 pl-3 text-center text-[17px] font-light text-ink">{fmtMin(a.startMin)}</b>
              <Avatar name={a.customerName ?? "مشتری"} />
              <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{a.customerName}</b><span className="block truncate text-[12.5px] text-ink3">{a.serviceName}</span></span>
              {a.status !== "CONFIRMED" && <Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge>}
              <ChevronLeft size={16} className="shrink-0 text-ink3" />
            </Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ClubBanner() {
  return (
    <section className="holo flex items-center gap-4 p-5">
      <div className="min-w-0 flex-1">
        <h2 className="text-[16.5px] font-bold">باشگاه مشتریان</h2>
        <p className="mt-1 text-[12.5px] leading-6 text-ink2">امتیاز و جایزه برای مشتری‌های همیشگی</p>
        <Link href="/loyalty" className="press btn-primary mt-3 inline-flex min-h-10 items-center gap-1 rounded-full px-5 text-[12.5px] font-bold">مشاهده<ChevronLeft size={14} /></Link>
      </div>
      <span aria-hidden className="orb grid size-20 shrink-0 place-items-center rounded-full"><Gift size={34} /></span>
    </section>
  );
}
