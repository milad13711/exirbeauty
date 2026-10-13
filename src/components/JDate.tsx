"use client";
import { useState } from "react";
import clsx from "clsx";
import { JALALI_MONTHS, jalaliToYmd, monthLength, ymdToJalali } from "@/lib/jalali";
import { todayLocal } from "@/lib/fmt";

const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);

/**
 * A Jalali (شمسی) date field: day / month / year selects that read and write a Gregorian "YYYY-MM-DD" value,
 * so it drops in where `<input type="date">` showed Gregorian dates to Persian users.
 */
export function JDate({ value, onChange, min, years, label = "تاریخ", compact, clearable }: {
  value: string; onChange: (ymd: string) => void; min?: string; years?: [number, number]; label?: string; compact?: boolean; clearable?: boolean;
}) {
  const now = ymdToJalali(todayLocal());
  const cur = value ? ymdToJalali(value) : null;
  const [draft, setDraft] = useState<{ jy?: number; jm?: number; jd?: number }>({});
  const jy = cur?.jy ?? draft.jy, jm = cur?.jm ?? draft.jm, jd = cur?.jd ?? draft.jd;
  const [fromY, toY] = years ?? [now.jy - 1, now.jy + 1];
  const yearList = Array.from({ length: toY - fromY + 1 }, (_, i) => toY - i);
  const days = jy && jm ? monthLength(jy, jm) : 31;
  const minJ = min ? ymdToJalali(min) : null;

  function set(p: { jy?: number; jm?: number; jd?: number }) {
    const n = { jy, jm, jd, ...p };
    if (n.jy && n.jm && n.jd) {
      let ymd = jalaliToYmd(n.jy, n.jm, n.jd);
      if (min && ymd < min) ymd = min;
      setDraft({}); onChange(ymd);
    } else setDraft(n);
  }
  const cls = clsx("min-h-10 cursor-pointer rounded-xl border border-line bg-surface px-2 text-sm outline-none focus:border-rose", compact && "!min-h-8 !text-xs");
  return (
    <span role="group" aria-label={label} className="inline-flex flex-wrap items-center gap-1.5" dir="rtl">
      <select aria-label={`روز ${label}`} value={jd ?? ""} onChange={(e) => set({ jd: +e.target.value })} className={cls}>
        {!jd && <option value="">روز</option>}
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => <option key={d} value={d} disabled={!!(minJ && jy === minJ.jy && jm === minJ.jm && d < minJ.jd)}>{fa(d)}</option>)}
      </select>
      <select aria-label={`ماه ${label}`} value={jm ?? ""} onChange={(e) => set({ jm: +e.target.value })} className={cls}>
        {!jm && <option value="">ماه</option>}
        {JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1} disabled={!!(minJ && jy === minJ.jy && i + 1 < minJ.jm)}>{m}</option>)}
      </select>
      <select aria-label={`سال ${label}`} value={jy ?? ""} onChange={(e) => set({ jy: +e.target.value })} className={cls}>
        {!jy && <option value="">سال</option>}
        {yearList.map((y) => <option key={y} value={y} disabled={!!(minJ && y < minJ.jy)}>{fa(y)}</option>)}
      </select>
      {clearable && value && <button type="button" onClick={() => { setDraft({}); onChange(""); }} className="cursor-pointer text-xs font-semibold text-ink3 hover:text-danger">پاک کردن</button>}
    </span>
  );
}
