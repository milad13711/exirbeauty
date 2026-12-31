"use client";
import Link from "next/link";
import { useState } from "react";
import { Building2, CalendarPlus, Crown, Sparkles } from "lucide-react";
import { Card, CardHead, PageTitle, Stat } from "@/components/ui";
import { Spinner } from "@/components/live/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { useQuery } from "@/lib/useQuery";
import { fa } from "@/lib/fa";

export default function AdminHome() {
  const q = useQuery(() => crm.adminTenants(), []);
  const [weekAgo] = useState(() => Date.now() - 7 * 86_400_000);
  if (q.error) return <p role="alert" className="text-sm text-danger">{errorText(q.error)}</p>;
  if (!q.data) return <Spinner />;
  const rows = q.data;
  const paid = rows.filter((t) => t.plan && t.plan.code !== "free").length;
  return (
    <>
      <PageTitle title="نمای کلی" sub="سالن‌های ثبت‌نام‌شده در اکسیر بیوتی" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="همه‌ی سالن‌ها" value={fa(rows.length)} tone="rose" icon={<Building2 size={16} />} />
        <Stat label="ثبت‌نام ۷ روز اخیر" value={fa(rows.filter((t) => Date.parse(t.createdAt) > weekAgo).length)} tone="sky" icon={<CalendarPlus size={16} />} />
        <Stat label="پلن پولی" value={fa(paid)} tone="gold" icon={<Crown size={16} />} />
        <Stat label="پلن رایگان" value={fa(rows.length - paid)} tone="sage" icon={<Sparkles size={16} />} />
      </div>
      <Card className="mt-5">
        <CardHead title="تازه‌ترین سالن‌ها" action={<Link href="/admin/tenants" className="text-xs font-bold">همه</Link>} />
        {rows.length === 0 ? <p className="p-5 text-sm text-ink3">هنوز سالنی ثبت‌نام نکرده است.</p> : (
          <ul className="divide-y divide-line">
            {rows.slice(0, 8).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><b className="min-w-0 truncate">{t.name}</b><span className="shrink-0 text-xs text-ink3">{t.plan?.title ?? "—"} · {new Date(t.createdAt).toLocaleDateString("fa-IR")}</span></li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
