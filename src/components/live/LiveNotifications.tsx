"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Card, EmptyState, PageTitle } from "@/components/ui";
import { LiveGate } from "./LiveGate";
import { PushButton } from "./PushButton";
import { Spinner } from "./ui";
import { crm } from "@/lib/crmApi";
import { faDate } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

function List() {
  const q = useQuery(crm.notifications, []);
  useEffect(() => { void crm.notificationsRead().catch(() => {}); }, []);
  if (!q.data) return <Spinner />;
  return (
    <>
      <PageTitle title="اعلان‌ها" sub="درخواست‌های نوبت و خبرهای پشتیبانی" actions={<PushButton />} />
      <Card className="p-2">
        {q.data.items.length ? (
          <ul className="divide-y divide-line">{q.data.items.map((n) => <li key={n.id}><Link href={n.href || "/dashboard"} className="block p-3 hover:bg-surface2"><b className="block text-sm">{n.title}</b><span className="block text-xs leading-6 text-ink2">{n.body}</span><span className="text-[11px] text-ink3">{faDate.full(n.createdAt.slice(0, 10))}</span></Link></li>)}</ul>
        ) : <EmptyState>اعلانی وجود ندارد.</EmptyState>}
      </Card>
    </>
  );
}
export function LiveNotifications() { return <LiveGate><List /></LiveGate>; }
