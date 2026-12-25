"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { JALALI_MONTHS, ymdToJalali } from "@/lib/jalali";
import { faDate, faNum, todayLocal } from "@/lib/fmt";
import { DayGrid, dayCell } from "./DayGrid";

const selectCls = "min-h-control flex-1 cursor-pointer rounded-xl border border-line bg-surface px-2 text-center text-sm font-bold outline-none focus:border-rose";
const arrow = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink2 hover:bg-surface2 disabled:cursor-default disabled:opacity-30";

/** The one look of a date field: the date in words; tapping it opens the calendar. */
function Trigger({ text, empty, label, compact, onOpen }: { text: string; empty: boolean; label: string; compact?: boolean; onOpen: () => void }) {
  return (
    <button type="button" aria-label={empty ? label : `${label}: ${text}`} aria-haspopup="dialog" onClick={onOpen}
      className={clsx("flex cursor-pointer items-center gap-2 rounded-control border border-line bg-surface font-bold outline-none focus-visible:border-rose", compact ? "min-h-control-sm px-3 text-[13px]" : "min-h-control w-full px-3.5 text-[14px]")}>
      <CalendarDays size={16} className="shrink-0 text-rose" />
      <span className={clsx("truncate", empty && "font-normal text-ink3")}>{text}</span>
    </button>
  );
}

/** A sheet above everything, so a date field works the same on a page and inside a dialog. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={(e) => { e.stopPropagation(); onClose(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div role="dialog" aria-modal="true" aria-label={title} dir="rtl" onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-t-sheet bg-surface p-4 shadow-[var(--shadow-pop)] sm:rounded-sheet">
        <div className="mb-3 flex items-center justify-between">
          <b className="text-[15px]">{title}</b>
          <button type="button" autoFocus onClick={onClose} aria-label="بستن" className="grid size-9 cursor-pointer place-items-center rounded-full text-ink3 hover:bg-surface2"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A Jalali (شمسی) date field that reads and writes a Gregorian "YYYY-MM-DD" value. */
export function JDate({ value, onChange, min, years, label = "تاریخ", compact, clearable }: {
  value: string; onChange: (ymd: string) => void; min?: string; years?: [number, number]; label?: string; compact?: boolean; clearable?: boolean;
}) {
  const today = todayLocal();
  const now = ymdToJalali(today);
  const [fromY, toY] = years ?? [now.jy - 1, now.jy + 1];
  const [view, setView] = useState<{ jy: number; jm: number } | null>(null); // non-null = open
  const open = () => {
    if (value) { const v = ymdToJalali(value); return setView({ jy: v.jy, jm: v.jm }); }
    // A birthday starts around the middle of the likely years, not at this year.
    setView(toY - fromY > 40 ? { jy: toY - 30, jm: 1 } : { jy: Math.min(Math.max(now.jy, fromY), toY), jm: now.jm });
  };
  const pick = (ymd: string) => { onChange(ymd); setView(null); };
  const step = (by: number) => setView((v) => v && (v.jm + by > 12 ? { jy: v.jy + 1, jm: 1 } : v.jm + by < 1 ? { jy: v.jy - 1, jm: 12 } : { jy: v.jy, jm: v.jm + by }));
  return (
    <>
      <Trigger text={value ? faDate.full(value).replace(/^\S+\s/, "") : `انتخاب ${label}`} empty={!value} label={label} compact={compact} onOpen={open} />
      {view && (
        <Sheet title={label} onClose={() => setView(null)}>
          <div className="mb-3 flex items-center gap-1.5">
            <button type="button" aria-label="ماه قبل" disabled={view.jy <= fromY && view.jm === 1} onClick={() => step(-1)} className={arrow}><ChevronRight size={18} /></button>
            <select aria-label="ماه" value={view.jm} onChange={(e) => setView({ ...view, jm: +e.target.value })} className={selectCls}>{JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
            <select aria-label="سال" value={view.jy} onChange={(e) => setView({ ...view, jy: +e.target.value })} className={selectCls}>{Array.from({ length: toY - fromY + 1 }, (_, i) => toY - i).map((y) => <option key={y} value={y}>{faNum(y)}</option>)}</select>
            <button type="button" aria-label="ماه بعد" disabled={view.jy >= toY && view.jm === 12} onClick={() => step(1)} className={arrow}><ChevronLeft size={18} /></button>
          </div>
          <DayGrid jy={view.jy} jm={view.jm} value={value} min={min} onPick={pick} />
          {clearable && value && <button type="button" onClick={() => pick("")} className="mt-2 min-h-control-sm cursor-pointer text-[13px] font-bold text-ink3 hover:text-danger">پاک کردن تاریخ</button>}
        </Sheet>
      )}
    </>
  );
}

/** A day that returns every year: month and day only. jm = 0 means not chosen. */
export function YearlyDate({ jm, jd, onChange, label = "تاریخ" }: { jm: number; jd: number; onChange: (jm: number, jd: number) => void; label?: string }) {
  const [month, setMonth] = useState<number | null>(null);
  return (
    <>
      <Trigger text={jm ? `${faNum(jd)} ${JALALI_MONTHS[jm - 1]}` : "تاریخ"} empty={!jm} label={label} onOpen={() => setMonth(jm || ymdToJalali(todayLocal()).jm)} />
      {month && (
        <Sheet title={label} onClose={() => setMonth(null)}>
          <select aria-label="ماه" value={month} onChange={(e) => setMonth(+e.target.value)} className={clsx(selectCls, "mb-3 w-full")}>{JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: month <= 6 ? 31 : 30 }, (_, i) => i + 1).map((d) => (
              <button key={d} type="button" aria-pressed={month === jm && d === jd} onClick={() => { onChange(month, d); setMonth(null); }} className={dayCell(month === jm && d === jd)}>{faNum(d)}</button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
