"use client";
import Link from "next/link";
import { useState } from "react";
import { Download } from "lucide-react";
import { Badge, Card, DataTable, PageTitle, TextButton, fieldCls } from "@/components/ui";
import { Chip } from "@/components/live/ui";
import { Loaded, dayTime, downloadCsv } from "@/components/live/admin";
import { RemindButton } from "@/components/live/ReminderForm";
import { adminApi, type PaymentRow } from "@/lib/adminApi";
import { faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { PAY_KIND, PAY_STATUS, PAY_TAG } from "../labels";

export default function AdminPayments() {
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const q = useQuery(() => adminApi.payments(status || undefined), [status]);
  const who = (p: PaymentRow) => (p.tenantId ? <Link href={`/admin/tenants/${p.tenantId}`} className="font-bold">{p.salon}</Link> : <span className="text-ink3">خریدار بدون سالن</span>);
  const badge = (p: PaymentRow) => <Badge tone={PAY_STATUS[p.status].tone}>{PAY_STATUS[p.status].label}</Badge>;
  const remind = (p: { id: string; description: string }) => <RemindButton about={{ type: "payment", id: p.id, label: p.description }} />;
  return (
    <>
      <PageTitle title="پرداخت‌ها" sub="همه‌ی تراکنش‌های درگاه" />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {[["", "همه"], ...Object.entries(PAY_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => <Chip key={k} active={status === k} onClick={() => setStatus(k)}>{l}</Chip>)}
        <select aria-label="نوع پرداخت" value={kind} onChange={(e) => setKind(e.target.value)} className={`${fieldCls} !w-44`}><option value="">همه‌ی انواع</option>{Object.entries(PAY_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <Loaded q={q}>{(all) => {
        const rows = all.filter((p) => !kind || p.kind === kind);
        const paid = rows.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amount, 0);
        const csv = () => downloadCsv("payments.csv", ["تاریخ", "سالن", "نوع", "برچسب", "شرح", "مبلغ (تومان)", "مالیات", "وضعیت", "کد پیگیری"], rows.map((p) => [dayTime(p.createdAt), p.salon ?? "", PAY_KIND[p.kind] ?? p.kind, p.tag ? PAY_TAG[p.tag] : "", p.description, p.amount, p.vat, PAY_STATUS[p.status].label, p.refId ?? ""]));
        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"><span>{faNum(rows.length)} تراکنش · موفق: <b>{toman(paid)}</b></span><TextButton onClick={csv}><Download size={15} /> خروجی اکسل</TextButton></div>
            {!rows.length ? <p className="p-5 text-sm text-ink3">تراکنشی نیست.</p> : (
              <DataTable rows={rows} keyOf={(p) => p.id}
                columns={[
                  { head: "تاریخ", cell: (p) => dayTime(p.createdAt) },
                  { head: "سالن", cell: who },
                  { head: "شرح", cell: (p) => <>{p.description}{p.failReason && <span className="block text-xs text-danger">{p.failReason}</span>}</> },
                  { head: "مبلغ", cell: (p) => toman(p.amount) },
                  { head: "برچسب", cell: (p) => (p.tag ? <Badge tone={p.tag === "FIRST" ? "sky" : "sage"}>{PAY_TAG[p.tag]}</Badge> : "—") },
                  { head: "وضعیت", cell: badge },
                  { head: "کد پیگیری", cell: (p) => <bdi dir="ltr">{p.refId ?? "—"}</bdi> },
                  { head: "", cell: remind },
                ]}
                mobile={(p) => <div className="flex items-start justify-between gap-3 px-4 py-3 text-sm"><span className="min-w-0">{who(p)}<span className="block text-xs text-ink3">{p.description} · {dayTime(p.createdAt)}{p.tag ? ` · ${PAY_TAG[p.tag]}` : ""}</span></span><span className="shrink-0 text-left">{toman(p.amount)}<span className="mt-1 block">{badge(p)}</span>{remind(p)}</span></div>} />
            )}
          </Card>
        );
      }}</Loaded>
    </>
  );
}
