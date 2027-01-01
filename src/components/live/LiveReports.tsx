"use client";
import { useState } from "react";
import { Card, CardHead, EmptyState, PageTitle, Stat, Tabs } from "@/components/ui";
import { LiveGate, canManage, useMe } from "./LiveGate";
import { ErrorNote, Spinner } from "./ui";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faNum, toman, todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const RANGES = [["1", "امروز"], ["7", "۷ روز"], ["30", "۳۰ روز"]] as const;
const back = (days: number) => { const d = new Date(`${todayLocal()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - days + 1); return d.toISOString().slice(0, 10); };

function Board() {
  const me = useMe();
  const [range, setRange] = useState<"1" | "7" | "30">("30");
  const q = useQuery(() => crm.summary(back(Number(range)), todayLocal()), [range]);
  if (!canManage(me)) return <Card className="p-8 text-center text-sm text-ink2">گزارش مالی فقط برای مدیر سالن است.</Card>;
  const s = q.data;
  return (
    <div className="space-y-4">
      <PageTitle title="گزارش‌ها" sub="از فاکتورها و هزینه‌های ثبت‌شده‌ی سالن شما" />
      <Tabs items={RANGES.map(([k, l]) => [k, l] as [typeof range, string])} value={range} onChange={setRange} />
      {q.loading && !s ? <Spinner /> : !s ? <ErrorNote message={errorText(q.error)} onRetry={q.reload} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="درآمد" value={toman(s.revenue)} sub={`${faNum(s.count)} فاکتور`} />
            <Stat label="هزینه‌ها" value={toman(s.expenses)} />
            <Stat label="خالص" value={toman(s.net)} tone="sage" />
            <Stat label="بدهی تازه" value={toman(s.newDebt)} tone="amber" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <CardHead title="روش دریافت" />
              <ul className="divide-y divide-line text-sm">{([["نقدی", s.cash], ["کارت", s.card], ["آنلاین", s.online], ["کیف پول", s.wallet]] as const).map(([l, v]) => <li key={l} className="flex justify-between py-2"><span>{l}</span><b>{toman(v)}</b></li>)}</ul>
            </Card>
            <Card className="p-5">
              <CardHead title="متخصص‌ها" />
              {s.byStaff.length ? <ul className="divide-y divide-line text-sm">{s.byStaff.map((p) => <li key={p.staffId} className="flex justify-between gap-3 py-2"><span>{p.name}<span className="block text-xs text-ink3">سهم {toman(p.commission)}</span></span><b>{toman(p.revenue)}</b></li>)}</ul> : <EmptyState>در این بازه فروشی ثبت نشده است.</EmptyState>}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
export function LiveReports() { return <LiveGate><Board /></LiveGate>; }
