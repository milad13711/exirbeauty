"use client";
import { useState } from "react";
import { Button, Field, FormActions, TextButton, fieldCls } from "@/components/ui";
import { isPhone } from "@/lib/validate";
import type { CustomerInput, CustomerRow, Gender } from "@/lib/crmApi";
import { DuplicateCheck, findDuplicates, type Matches } from "./DuplicateCheck";
import { normalizePhone } from "@/lib/similar";
import { JDate, YearlyDate } from "@/components/JDate";
import { formatOccasion, parseOccasion, type CustomerOccasion } from "@/lib/occasions";
import { Trash2 } from "lucide-react";

const split = (s: string) => s.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean);
const GENDERS: [Gender, string][] = [["FEMALE", "زن"], ["MALE", "مرد"], ["OTHER", "سایر"]];

type Initial = { name?: string; phone?: string; gender?: Gender; birthDate?: string | null; note?: string; tags?: string[]; allergies?: string[]; occasions?: string[]; source?: string };

export function CustomerForm({ initial = {}, submitLabel, onSubmit, onCancel, onExisting }: { initial?: Initial; submitLabel: string; onSubmit: (b: CustomerInput & { name: string; phone: string }) => Promise<void>; onCancel?: () => void; /** Set when creating: check for an existing record first. */ onExisting?: (c: CustomerRow) => void }) {
  const [dup, setDup] = useState<Matches | null>(null);
  const [name, setName] = useState(initial.name ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [gender, setGender] = useState<Gender>(initial.gender ?? "FEMALE");
  const [birth, setBirth] = useState(initial.birthDate?.slice(0, 10) ?? "");
  const [note, setNote] = useState(initial.note ?? "");
  const [tags, setTags] = useState((initial.tags ?? []).join("، "));
  const [allergies, setAllergies] = useState((initial.allergies ?? []).join("، "));
  const [occasions, setOccasions] = useState<CustomerOccasion[]>(() => (initial.occasions ?? []).map(parseOccasion));
  const patch = (i: number, p: Partial<CustomerOccasion>) => setOccasions((l) => l.map((o, x) => (x === i ? { ...o, ...p } : o)));
  const [source, setSource] = useState(initial.source ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e?: React.FormEvent, confirmedNew = false) {
    e?.preventDefault();
    if (name.trim().length < 2) return setErr("نام را وارد کنید.");
    if (!isPhone(normalizePhone(phone))) return setErr("شماره موبایل معتبر نیست (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).");
    setErr(""); setBusy(true);
    try {
      if (onExisting && !confirmedNew) {
        const m = await findDuplicates(name, phone);
        if (m) return setDup(m);
      }
      await onSubmit({ name: name.trim(), phone: normalizePhone(phone), gender, birthDate: birth || null, note: note.trim(), tags: split(tags), allergies: split(allergies), occasions: occasions.filter((o) => o.title.trim()).map(formatOccasion), source: source.trim() });
    } catch (e) {
      const { errorText } = await import("@/lib/api");
      setErr(errorText(e));
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="form-grid">
        <Field label="نام و نام خانوادگی"><input value={name} onChange={(e) => { setName(e.target.value); setDup(null); }} className={fieldCls} autoComplete="off" /></Field>
        <Field label="شماره موبایل"><input value={phone} onChange={(e) => { setPhone(e.target.value); setDup(null); }} inputMode="tel" dir="ltr" placeholder="09123456789" style={{ textAlign: "right" }} className={fieldCls} /></Field>
        <Field label="جنسیت"><select value={gender} onChange={(e) => setGender(e.target.value as Gender)} className={fieldCls}>{GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="تاریخ تولد"><JDate value={birth} onChange={setBirth} years={[1310, 1400]} label="تاریخ تولد" clearable /></Field>
        <Field label="برچسب‌ها (با ویرگول جدا کنید)"><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="وفادار، VIP" className={fieldCls} /></Field>
        <Field label="نحوه‌ی آشنایی"><input value={source} onChange={(e) => setSource(e.target.value)} placeholder="معرفی دوست، اینستاگرام…" className={fieldCls} /></Field>
        <Field label="حساسیت‌ها" wide><input value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="PPD، پارافین" className={fieldCls} /></Field>
      </div>
      <div role="group" aria-label="مناسبت‌ها">
        <p className="mb-1.5 text-xs font-bold text-ink2">مناسبت‌ها</p>
        <div className="space-y-2">
          {occasions.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input aria-label="عنوان مناسبت" list="occasion-titles" value={o.title} maxLength={50} onChange={(e) => patch(i, { title: e.target.value })} placeholder="سالگرد ازدواج" className={`${fieldCls} min-w-0 flex-1`} />
              <div className="w-36 shrink-0"><YearlyDate jm={o.jm} jd={o.jd} label="تاریخ مناسبت" onChange={(jm, jd) => patch(i, { jm, jd })} /></div>
              <button type="button" aria-label="حذف مناسبت" onClick={() => setOccasions((l) => l.filter((_, x) => x !== i))} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-ink3 hover:text-danger"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
        <datalist id="occasion-titles">{["سالگرد ازدواج", "سالگرد نامزدی", "تولد فرزند", "تولد همسر"].map((t) => <option key={t} value={t} />)}</datalist>
        <TextButton onClick={() => setOccasions((l) => [...l, { title: "", jm: 0, jd: 0 }])}>+ مناسبت</TextButton>
      </div>
      <Field label="یادداشت"><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={fieldCls} /></Field>
      {dup && onExisting && <DuplicateCheck matches={dup} onPick={onExisting} onNew={() => { setDup(null); void submit(undefined, true); }} />}
      {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-sm text-danger">{err}</p>}
      <FormActions>
        <Button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : submitLabel}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>انصراف</Button>}
      </FormActions>
    </form>
  );
}
