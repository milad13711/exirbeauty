"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, Button, Card, CardHead, Field, FormActions, TextButton, fieldCls } from "@/components/ui";
import { Chip, ErrorNote, Spinner } from "./ui";
import { crm, type AccountKind, type FinAccount, type Staff } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { faNum, todayLocal, toman } from "@/lib/fmt";
import { JALALI_MONTHS } from "@/lib/jalali";
import { monthOf, monthRange } from "@/components/JalaliCalendar";
import { useQuery } from "@/lib/useQuery";

const KIND: Record<AccountKind, string> = { CASHBOX: "صندوق", BANK: "حساب سالن", PERSONAL: "حساب شخصی" };
const label = (a: FinAccount) => `${a.name}${a.cardLast4 ? ` · ${faNum(a.cardLast4)}` : ""} (${KIND[a.kind]})`;

/** «Where did the money go?» — boxes for cash, bank accounts for card and online. Hidden while there is nothing to choose. */
export function AccountSelect({ accounts, method, value, onChange }: { accounts: FinAccount[]; method: string; value: string | null | undefined; onChange: (id: string | null) => void }) {
  if (method === "WALLET" || method === "GIFT") return null;
  const cash = method === "CASH";
  const list = accounts.filter((a) => a.active && (a.kind === "CASHBOX") === cash);
  if (!list.length) return null;
  return (
    <select aria-label="حساب دریافت" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={fieldCls}>
      <option value="">{cash ? "صندوق اصلی" : "به کدام حساب واریز شد؟"}</option>
      {list.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
    </select>
  );
}

function AddAccount({ staff, onDone }: { staff: Staff[]; onDone: () => void }) {
  const [kind, setKind] = useState<AccountKind>("BANK");
  const [name, setName] = useState(""); const [staffId, setStaffId] = useState(""); const [last4, setLast4] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setErr("");
    try { await crm.createAccount({ kind, name: name.trim(), staffId: staffId || null, cardLast4: last4.trim() }); onDone(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3 border-t border-line px-5 py-4">
      <div className="flex flex-wrap gap-1.5">{(Object.keys(KIND) as AccountKind[]).map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{KIND[k]}</Chip>)}</div>
      <div className="form-grid">
        <Field label="نام"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "CASHBOX" ? "صندوق دوم" : "مثلاً ملت سالن"} className={fieldCls} /></Field>
        {kind === "PERSONAL" && (
          <Field label="متعلق به">
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={fieldCls}><option value="">مدیر / شخص دیگر</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </Field>
        )}
        {kind !== "CASHBOX" && <Field label="۴ رقم آخر کارت (اختیاری)"><input value={last4} onChange={(e) => setLast4(e.target.value)} inputMode="numeric" maxLength={4} dir="ltr" className={fieldCls} /></Field>}
      </div>
      {err && <ErrorNote message={err} />}
      <FormActions><Button disabled={busy || name.trim().length < 2} onClick={save}>ثبت حساب</Button></FormActions>
    </div>
  );
}

export function AccountsTab({ staff }: { staff: Staff[] }) {
  const [month, setMonth] = useState(() => monthOf(todayLocal()));
  const { from, to } = monthRange(month);
  const q = useQuery(() => crm.accountReport(from, to), [from, to]);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const step = (by: number) => setMonth(({ jy, jm }) => (jm + by > 12 ? { jy: jy + 1, jm: 1 } : jm + by < 1 ? { jy: jy - 1, jm: 12 } : { jy, jm: jm + by }));
  async function toggle(a: FinAccount) { setErr(""); try { await crm.updateAccount(a.id, { active: !a.active }); await q.reload(); } catch (e) { setErr(errorText(e)); } }
  const d = q.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-3">
        <button type="button" aria-label="ماه قبل" onClick={() => step(-1)} className="grid size-10 cursor-pointer place-items-center rounded-xl hover:bg-surface2"><ChevronRight size={18} /></button>
        <b>{JALALI_MONTHS[month.jm - 1]} {faNum(month.jy)}</b>
        <button type="button" aria-label="ماه بعد" onClick={() => step(1)} className="grid size-10 cursor-pointer place-items-center rounded-xl hover:bg-surface2"><ChevronLeft size={18} /></button>
      </div>
      {q.error && <ErrorNote message={errorText(q.error)} onRetry={q.reload} />}
      {err && <ErrorNote message={err} />}
      {!d ? q.loading && <Spinner /> : (
        <>
          <Card>
            <CardHead title="حساب‌ها و صندوق" hint="گردش همین ماه" />
            <ul className="divide-y divide-line">
              <li className="flex justify-between gap-3 px-5 py-3 text-sm"><b>صندوق اصلی (نقد)</b><b>{toman(d.mainCash)}</b></li>
              {d.accounts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm">
                  <span className={`min-w-0 flex-1 ${a.active ? "" : "opacity-50"}`}><b>{a.name}</b><span className="block text-xs text-ink3">{KIND[a.kind]}{a.staffId && ` · ${staff.find((s) => s.id === a.staffId)?.name ?? ""}`}{a.cardLast4 && ` · ${faNum(a.cardLast4)}`}</span></span>
                  <span className="text-left"><b>{toman(a.received)}</b>{a.spent > 0 && <span className="block text-xs text-ink3">برداشت {toman(a.spent)}</span>}</span>
                  <TextButton tone="muted" onClick={() => void toggle(a)}>{a.active ? "غیرفعال" : "فعال"}</TextButton>
                </li>
              ))}
              {d.unassigned !== 0 && <li className="flex justify-between gap-3 px-5 py-3 text-sm"><span>کارت و آنلاینِ بدون حساب <Badge tone="amber">مشخص نشده</Badge></span><b>{toman(d.unassigned)}</b></li>}
            </ul>
            {adding ? <AddAccount staff={staff} onDone={() => { setAdding(false); void q.reload(); }} /> : <TextButton className="mx-5 mb-4 mt-2" onClick={() => setAdding(true)}>+ حساب جدید</TextButton>}
          </Card>
          {d.settlements.length > 0 && (
            <Card>
              <CardHead title="تسویه با متخصص‌ها" hint="پورسانت ماه، منهای پولی که به حساب خودشان رفته" />
              <ul className="divide-y divide-line">
                {d.settlements.map((s) => (
                  <li key={s.staffId} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                    <span><b>{s.name}</b><span className="block text-xs text-ink3">پورسانت {toman(s.commission)}{s.received > 0 && ` · به حساب خودش ${toman(s.received)}`}{s.spent > 0 && ` · خرج سالن از حسابش ${toman(s.spent)}`}</span></span>
                    <b className={s.payable < 0 ? "text-danger" : "text-sage"}>{s.payable < 0 ? `به سالن بدهکار: ${toman(-s.payable)}` : `پرداختی سالن: ${toman(s.payable)}`}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
