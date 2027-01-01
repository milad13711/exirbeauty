"use client";
import { useState } from "react";
import { Button, Card, CardHead, EmptyState, PageTitle, Stat, fieldCls } from "@/components/ui";
import { LiveGate, canManage, useMe } from "./LiveGate";
import { ErrorNote, Spinner } from "./ui";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faDate, faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

function Board() {
  const me = useMe();
  const q = useQuery(crm.settlements, []);
  const [open, setOpen] = useState<{ id: string; amount: string; method: "CASH" | "CARD" } | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (!canManage(me)) return <Card className="p-8 text-center text-sm text-ink2">تسویه فقط برای مدیر سالن است.</Card>;
  if (q.loading && !q.data) return <Spinner />;
  if (!q.data) return <ErrorNote message={errorText(q.error)} onRetry={q.reload} />;
  const { staff, history } = q.data;
  const name = (id: string) => staff.find((s) => s.staffId === id)?.name ?? "—";
  async function pay() {
    if (!open) return;
    setErr(""); setBusy(true);
    try { await crm.settle({ staffId: open.id, amount: Math.round(Number(open.amount)), method: open.method }); setOpen(null); await q.reload(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <PageTitle title="تسویه پرسنل" sub="سهم هر متخصص از فاکتورهای ثبت‌شده، منهای آنچه دریافت کرده است" />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="بدهی به پرسنل" value={toman(staff.reduce((a, s) => a + Math.max(0, s.payable), 0))} tone="amber" />
        <Stat label="متخصص‌ها" value={faNum(staff.length)} />
      </div>
      <Card className="p-5">
        {staff.length ? (
          <ul className="divide-y divide-line">
            {staff.map((s) => (
              <li key={s.staffId} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">{s.name}<span className="block text-xs font-normal text-ink3">سهم {toman(s.commission)} · دریافتی {toman(s.received + s.settled)}</span></p>
                  <span className="flex items-center gap-3"><b>{toman(s.payable)}</b>{s.payable > 0 && <button className="cursor-pointer text-xs font-bold text-rose" onClick={() => { setErr(""); setOpen({ id: s.staffId, amount: String(s.payable), method: "CARD" }); }}>ثبت پرداخت</button>}</span>
                </div>
                {open?.id === s.staffId && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input dir="ltr" inputMode="numeric" aria-label="مبلغ" className={`${fieldCls} !w-40`} value={open.amount} onChange={(e) => setOpen({ ...open, amount: e.target.value })} />
                    <select aria-label="روش پرداخت" className={`${fieldCls} !w-32`} value={open.method} onChange={(e) => setOpen({ ...open, method: e.target.value as "CASH" | "CARD" })}><option value="CARD">کارت</option><option value="CASH">نقدی</option></select>
                    <Button disabled={busy || !(Number(open.amount) > 0)} onClick={pay}>پرداخت شد</Button>
                    <Button variant="ghost" onClick={() => setOpen(null)}>انصراف</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <EmptyState>هنوز متخصصی ثبت نشده است.</EmptyState>}
        {err && <ErrorNote message={err} />}
      </Card>
      {!!history.length && (
        <Card className="p-5">
          <CardHead title="پرداخت‌های ثبت‌شده" />
          <ul className="divide-y divide-line text-sm">{history.map((h) => <li key={h.id} className="flex justify-between gap-3 py-2"><span className="text-ink2">{faDate.full(h.date)} · {name(h.staffId)} · {h.method === "CASH" ? "نقدی" : "کارت"}</span><b>{toman(h.amount)}</b></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
export function LiveSettle() { return <LiveGate><Board /></LiveGate>; }
