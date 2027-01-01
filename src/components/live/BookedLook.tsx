"use client";
import { useState } from "react";
import { TextButton, fieldCls } from "@/components/ui";
import { ErrorNote } from "./ui";
import { crm, type BookedStyle } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { digits } from "@/lib/validate";
import { toman } from "@/lib/fmt";

/** What the customer asked for on an appointment: the picture(s), the link, and what it adds to the price. */
export function BookedLook({ look, price, locked, onChanged }: { look: BookedStyle; price: number; locked: boolean; onChanged: () => Promise<void> }) {
  const [edit, setEdit] = useState(false);
  const [extra, setExtra] = useState(String(look.extra || ""));
  const [err, setErr] = useState("");
  async function save() {
    setErr("");
    try { await crm.setStyleExtra(look.appointmentId, Number(digits(extra).replace(/\D/g, "")) || 0); setEdit(false); await onChanged(); } catch (e) { setErr(errorText(e)); }
  }
  const pictures = [look.photoUrl && { url: look.photoUrl, alt: "عکس ارسالی مشتری" }, look.url && { url: look.url, alt: look.title }].filter((p): p is { url: string; alt: string } => !!p);
  return (
    <div className="space-y-1.5 rounded-xl border border-line bg-surface p-3">
      <p className="text-xs"><b>{look.title}</b> · قیمت نوبت {toman(price)}{look.extra > 0 && ` (شامل ${toman(look.extra)} بابت مدل)`}</p>
      {pictures.length > 0 && (
        <div className="flex gap-2">
          {pictures.map((p) => (
            <a key={p.url} href={p.url} target="_blank" rel="noreferrer" aria-label={`بزرگ‌نمایی ${p.alt}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.alt} className="size-24 rounded-lg object-cover" />
            </a>
          ))}
        </div>
      )}
      {look.link && <a href={look.link} target="_blank" rel="noreferrer noopener" className="block truncate text-xs font-bold text-rose" dir="ltr">{look.link}</a>}
      {!locked && (edit ? (
        <div className="flex items-center gap-2">
          <input aria-label="مبلغ اضافه (تومان)" placeholder="مبلغ اضافه (تومان)" value={extra} onChange={(e) => setExtra(e.target.value)} inputMode="numeric" className={fieldCls} />
          <TextButton onClick={save}>ثبت</TextButton>
        </div>
      ) : <TextButton onClick={() => setEdit(true)}>تعیین مبلغ مدل</TextButton>)}
      {err && <ErrorNote message={err} />}
    </div>
  );
}
