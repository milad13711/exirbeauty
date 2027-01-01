"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download } from "lucide-react";
import { Card, DataTable, PageTitle, TextButton, fieldCls } from "@/components/ui";
import { Chip } from "@/components/live/ui";
import { Loaded, STATE, StateBadge, day, downloadCsv } from "@/components/live/admin";
import { adminApi, type Salon } from "@/lib/adminApi";
import { faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { digits } from "@/lib/validate";

const filters = [["ALL", "همه"], ["ACTIVE", STATE.ACTIVE.label], ["EXPIRING", "رو به پایان"], ["FREE", STATE.FREE.label], ["TRIAL", STATE.TRIAL.label], ["EXPIRED", STATE.EXPIRED.label], ["SUSPENDED", STATE.SUSPENDED.label]] as const;
const sorts = { new: "تازه‌ترین", active: "آخرین فعالیت", paid: "بیشترین پرداخت", expiry: "نزدیک‌ترین پایان" } as const;

export default function AdminTenants() {
  const q = useQuery(adminApi.salons, []);
  const router = useRouter();
  const [find, setFind] = useState("");
  const [f, setF] = useState<(typeof filters)[number][0]>("ALL");
  const [plan, setPlan] = useState("");
  const [sort, setSort] = useState<keyof typeof sorts>("new");
  const match = (t: Salon, k: typeof f) => k === "ALL" || (k === "EXPIRING" ? t.expiring : t.state === k);

  return (
    <Loaded q={q}>{(all) => {
      const needle = digits(find).trim().toLowerCase();
      const by: Record<keyof typeof sorts, (t: Salon) => string | number> = { new: (t) => -Date.parse(t.createdAt), active: (t) => -Date.parse(t.lastActivity ?? "1970"), paid: (t) => -t.paidTotal, expiry: (t) => (t.expiresAt ? Date.parse(t.expiresAt) : Number.MAX_SAFE_INTEGER) };
      const rows = all
        .filter((t) => match(t, f) && (!plan || t.plan?.code === plan) && (!needle || [t.name, t.city, t.slug, t.owner?.name, t.owner?.phone].some((v) => v?.toLowerCase().includes(needle))))
        .sort((a, b) => Number(by[sort](a)) - Number(by[sort](b)));
      const planList = [...new Map(all.flatMap((t) => (t.plan ? [[t.plan.code, t.plan.title] as const] : []))).entries()];
      const csv = () => downloadCsv("salons.csv", ["سالن", "شهر", "مالک", "موبایل", "پلن", "وضعیت", "عضویت", "پایان اشتراک", "مشتریان", "نوبت‌ها", "آخرین فعالیت", "مجموع پرداخت (تومان)"],
        rows.map((t) => [t.name, t.city, t.owner?.name ?? "", t.owner?.phone ?? "", t.plan?.title ?? "", STATE[t.state].label, day(t.createdAt), day(t.expiresAt), t.customers, t.appointments, day(t.lastActivity), t.paidTotal]));
      return (
        <>
          <PageTitle title="سالن‌ها" sub={`${faNum(all.length)} سالن · برای مدیریت هر سالن روی آن بزنید`} actions={<TextButton onClick={csv}><Download size={15} /> خروجی اکسل</TextButton>} />
          <div className="mb-3 flex flex-wrap gap-2">
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="جستجوی نام، شهر یا موبایل" aria-label="جستجو" className={`${fieldCls} !w-full sm:!w-72`} />
            <select value={plan} onChange={(e) => setPlan(e.target.value)} aria-label="پلن" className={`${fieldCls} !w-40`}><option value="">همه‌ی پلن‌ها</option>{planList.map(([c, t]) => <option key={c} value={c}>{t}</option>)}</select>
            <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)} aria-label="مرتب‌سازی" className={`${fieldCls} !w-44`}>{Object.entries(sorts).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </div>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{filters.map(([k, l]) => <Chip key={k} active={f === k} onClick={() => setF(k)}>{l} ({faNum(all.filter((t) => match(t, k)).length)})</Chip>)}</div>
          <Card>
            {rows.length === 0 ? <p className="p-5 text-sm text-ink3">{all.length ? "چیزی پیدا نشد." : "هنوز سالنی ثبت‌نام نکرده است."}</p> : (
              <DataTable rows={rows} keyOf={(t) => t.id} onRow={(t) => router.push(`/admin/tenants/${t.id}`)}
                columns={[
                  { head: "سالن", cell: (t) => <><Link href={`/admin/tenants/${t.id}`} className="font-bold">{t.name}</Link><span className="block text-xs text-ink3">{t.owner?.name ?? "بدون مالک"} · <bdi dir="ltr">{t.owner?.phone ?? "—"}</bdi></span></> },
                  { head: "پلن", cell: (t) => t.plan?.title ?? "—" },
                  { head: "وضعیت", cell: (t) => <><StateBadge state={t.state} />{t.expiring && <span className="mt-1 block text-xs text-amber">{faNum(Math.max(0, t.daysLeft!))} روز مانده</span>}</> },
                  { head: "مشتری / نوبت", cell: (t) => `${faNum(t.customers)} / ${faNum(t.appointments)}` },
                  { head: "آخرین فعالیت", cell: (t) => day(t.lastActivity) },
                  { head: "پرداختی", cell: (t) => (t.paidTotal ? toman(t.paidTotal) : "—") },
                ]}
                mobile={(t) => (
                  <Link href={`/admin/tenants/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0"><b className="block truncate text-sm">{t.name}</b><span className="text-xs text-ink3">{t.plan?.title ?? "—"} · <bdi dir="ltr">{t.owner?.phone ?? "—"}</bdi></span></span>
                    <StateBadge state={t.state} />
                  </Link>
                )} />
            )}
          </Card>
        </>
      );
    }}</Loaded>
  );
}
