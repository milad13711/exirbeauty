"use client";
import { useState } from "react";
import { Card, PageTitle, fieldCls } from "@/components/ui";
import { Spinner } from "@/components/live/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { useQuery } from "@/lib/useQuery";
import { digits } from "@/lib/validate";

export default function AdminTenants() {
  const q = useQuery(() => crm.adminTenants(), []);
  const plans = useQuery(() => crm.plans(), []);
  const [find, setFind] = useState("");
  const [err, setErr] = useState("");

  async function setPlan(id: string, name: string, code: string, title: string) {
    if (!window.confirm(`پلن «${name}» به «${title}» تغییر کند؟`)) return;
    setErr("");
    try { await crm.setTenantPlan(id, code); await q.reload(); } catch (e) { setErr(errorText(e)); }
  }

  if (q.error) return <p role="alert" className="text-sm text-danger">{errorText(q.error)}</p>;
  if (!q.data) return <Spinner />;
  const needle = digits(find).trim();
  const rows = q.data.filter((t) => !needle || [t.name, t.city, t.owner?.name, t.owner?.phone].some((v) => v?.includes(needle)));
  return (
    <>
      <PageTitle title="سالن‌ها" sub="سالن‌های ثبت‌نام‌شده و پلن هر کدام" />
      <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="جستجوی نام، شهر یا موبایل" className={`${fieldCls} mb-3 max-w-md`} />
      {err && <p role="alert" className="mb-3 rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
      <Card>
        {rows.length === 0 ? <p className="p-5 text-sm text-ink3">{q.data.length ? "چیزی پیدا نشد." : "هنوز سالنی ثبت‌نام نکرده است."}</p> : (
          <ul className="divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                <div className="min-w-0 flex-1 basis-52">
                  <b className="block truncate text-sm">{t.name}</b>
                  <p className="text-xs text-ink3">{t.owner?.name ?? "بدون مالک"} · <bdi dir="ltr">{t.owner?.phone ?? "—"}</bdi>{t.city ? ` · ${t.city}` : ""}</p>
                </div>
                <span className="text-xs text-ink3">{new Date(t.createdAt).toLocaleDateString("fa-IR")}</span>
                <select aria-label={`پلن ${t.name}`} value={t.plan?.code ?? ""} onChange={(e) => { const p = plans.data?.find((x) => x.code === e.target.value); if (p) void setPlan(t.id, t.name, p.code, p.title); }} className={`${fieldCls} !w-36`}>
                  {!t.plan && <option value="">—</option>}
                  {plans.data?.map((p) => <option key={p.code} value={p.code}>{p.title}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
