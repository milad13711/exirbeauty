"use client";
import Link from "next/link";
import { Card, PageTitle } from "@/components/ui";
import { Loaded, dayTime } from "@/components/live/admin";
import { adminApi } from "@/lib/adminApi";
import { useQuery } from "@/lib/useQuery";
import { AUDIT_LABEL } from "../labels";

export default function AdminAudit() {
  const q = useQuery(adminApi.audit, []);
  return (
    <>
      <PageTitle title="گزارش فعالیت" sub="۲۰۰ رویداد آخر: چه کسی، چه کاری، روی کدام سالن" />
      <Card>
        <Loaded q={q}>{(rows) => (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span><b>{AUDIT_LABEL[r.action] ?? r.action}</b>{r.target && <> · <Link href={`/admin/tenants/${r.entityId}`} className="font-bold underline">{r.target}</Link></>}</span>
                <span className="text-xs text-ink3">{r.actor ?? "سیستم"} · {dayTime(r.at)}</span>
              </li>
            ))}
            {!rows.length && <li className="p-5 text-sm text-ink3">رویدادی ثبت نشده است.</li>}
          </ul>
        )}</Loaded>
      </Card>
    </>
  );
}
