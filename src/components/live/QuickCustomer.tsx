"use client";
import { useState } from "react";
import { Button, fieldCls, TextButton } from "@/components/ui";
import { crm, type CustomerRow } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import { digits, isPhone } from "@/lib/validate";
import { normalizePhone } from "@/lib/similar";
import { DuplicateCheck, findDuplicates, type Matches } from "./DuplicateCheck";

/** Pick a customer, or add one without leaving the appointment being booked. */
export function QuickCustomer({ onPick }: { onPick: (c: CustomerRow) => void }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dup, setDup] = useState<Matches | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const found = useQuery(() => (q.trim().length >= 2 && !adding ? crm.customers({ q: digits(q.trim()), limit: 6 }) : Promise.resolve(null)), [q, adding]);

  const full = normalizePhone(phone);
  // As soon as the number is complete, say who already owns it — before any name is typed.
  const owner = useQuery(() => (adding && isPhone(full) ? crm.matchCustomer({ phone: full }) : Promise.resolve(null)), [full, adding]);
  const taken = owner.data?.same && owner.data.same.phone === full ? owner.data : null;

  function start() {
    const typed = q.trim();
    if (/^\+?\d+$/.test(digits(typed).replace(/[\s-]/g, ""))) setPhone(typed); else setName(typed);
    setAdding(true);
  }
  async function create(confirmedNew = false) {
    if (!isPhone(full)) return setErr("شماره موبایل را کامل وارد کنید.");
    if (name.trim().length < 2) return setErr("نام مشتری را وارد کنید.");
    setBusy(true); setErr("");
    try {
      const m = confirmedNew ? null : await findDuplicates(name, full);
      if (m) return setDup(m);
      onPick(await crm.createCustomer({ name: name.trim(), phone: full }));
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void create(); } };

  if (!adding) {
    return (
      <div className="space-y-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="جستجوی مشتری" placeholder="نام یا شماره‌ی مشتری…" className={fieldCls} autoFocus />
        {found.data && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {found.data.items.map((c) => <li key={c.id}><button type="button" onClick={() => onPick(c)} className="flex min-h-11 w-full cursor-pointer items-center justify-between px-3 text-right text-sm hover:bg-surface2"><b>{c.name}</b><bdi dir="ltr" className="text-xs text-ink3">{c.phone}</bdi></button></li>)}
            {!found.data.items.length && <li className="px-3 py-2 text-xs text-ink3">پیدا نشد.</li>}
          </ul>
        )}
        <TextButton onClick={start}>+ مشتری جدید</TextButton>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <input value={phone} onChange={(e) => { setPhone(e.target.value); setDup(null); setErr(""); }} onKeyDown={enter} aria-label="شماره موبایل مشتری" placeholder="شماره موبایل" inputMode="tel" dir="ltr" style={{ textAlign: "right" }} className={fieldCls} autoFocus />
      {taken ? <DuplicateCheck matches={taken} onPick={onPick} onNew={() => {}} /> : (
        <>
          <input value={name} onChange={(e) => { setName(e.target.value); setDup(null); setErr(""); }} onKeyDown={enter} aria-label="نام مشتری" placeholder="نام و نام خانوادگی" className={fieldCls} />
          {dup && <DuplicateCheck matches={dup} onPick={onPick} onNew={() => { setDup(null); void create(true); }} />}
          {err && <p role="alert" className="text-xs text-danger">{err}</p>}
        </>
      )}
      <div className="flex gap-2">
        {!taken && !dup && <Button type="button" variant="soft" disabled={busy} onClick={() => void create()}>{busy ? "…" : "ثبت مشتری و ادامه"}</Button>}
        <Button type="button" variant="ghost" onClick={() => { setAdding(false); setDup(null); setErr(""); }}>بازگشت</Button>
      </div>
    </div>
  );
}
