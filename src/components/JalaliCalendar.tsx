"use client";
import { useState } from "react";
import clsx from "clsx";
import { DayGrid } from "./DayGrid";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Cake, PartyPopper } from "lucide-react";
import { JALALI_MONTHS, jalaliToYmd, monthLength, ymdToJalali } from "@/lib/jalali";
import { addDays, faDate, faNum, todayLocal } from "@/lib/fmt";

export type JMonth = { jy: number; jm: number };
export const monthOf = (ymd: string): JMonth => { const { jy, jm } = ymdToJalali(ymd); return { jy, jm }; };
export const monthRange = ({ jy, jm }: JMonth) => ({ from: jalaliToYmd(jy, jm, 1), to: jalaliToYmd(jy, jm, monthLength(jy, jm)) });
const shift = ({ jy, jm }: JMonth, by: 1 | -1): JMonth => (jm + by > 12 ? { jy: jy + 1, jm: 1 } : jm + by < 1 ? { jy: jy - 1, jm: 12 } : { jy, jm: jm + by });

const arrow = "grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-ink2 hover:bg-surface2 disabled:opacity-30";

/** A Shamsi month, Saturday first. `counts` puts a small number under busy days. RTL: the right arrow goes back. */
export function MonthGrid({ month, onMonth, value, onPick, min, counts, marks }: {
  month: JMonth; onMonth: (m: JMonth) => void; value: string; onPick: (ymd: string) => void; min?: string; counts?: Record<string, number>; marks?: Record<string, string>; // date → what is celebrated
}) {
  const { from, to } = monthRange(month);
  const today = todayLocal();
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="ماه قبل" disabled={!!min && from <= min} onClick={() => onMonth(shift(month, -1))} className={arrow}><ChevronRight size={18} /></button>
        <b className="text-[15px]">{JALALI_MONTHS[month.jm - 1]} {faNum(month.jy)}</b>
        <button type="button" aria-label="ماه بعد" onClick={() => onMonth(shift(month, 1))} className={arrow}><ChevronLeft size={18} /></button>
      </div>
      <DayGrid jy={month.jy} jm={month.jm} value={value} min={min} onPick={onPick}
        label={(d) => marks?.[d]}
        mark={(d, on) => !!marks?.[d] && (/تولد/.test(marks[d]) ? <Cake size={11} aria-hidden className={clsx("absolute right-1 top-1", on ? "text-white" : "text-rose")} /> : <PartyPopper size={11} aria-hidden className={clsx("absolute right-1 top-1", on ? "text-white" : "text-rose")} />)}
        note={(d, on) => !!counts?.[d] && <span className={clsx("text-[10px] font-bold leading-3", on ? "text-white" : "text-rose")}>{faNum(counts[d])}</span>} />
      {today >= from && today <= to || (!!min && min > to) ? null : <button type="button" onClick={() => { onMonth(monthOf(today)); onPick(today); }} className="mt-2 min-h-control-sm cursor-pointer text-[13px] font-bold text-rose">امروز</button>}
    </div>
  );
}

/** One field that says the date in words and opens the month below it. `arrows` adds previous/next day buttons. */
export function DateField({ value, onChange, min, arrows }: { value: string; onChange: (ymd: string) => void; min?: string; arrows?: boolean }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value));
  const toggle = () => { if (!open) setMonth(monthOf(value)); setOpen(!open); };
  return (
    <div className="rounded-control border border-line">
      <div className="flex min-h-control items-center">
        {arrows && <button type="button" aria-label="روز قبل" disabled={!!min && value <= min} onClick={() => onChange(addDays(value, -1))} className={arrow}><ChevronRight size={18} /></button>}
        <button type="button" aria-expanded={open} onClick={toggle} className="flex min-h-control flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-1 text-[13px] font-bold sm:text-[14px]">
          <CalendarDays size={16} className="text-rose" />{faDate.full(value)}<ChevronDown size={15} className={clsx("text-ink3 transition-transform", open && "rotate-180")} />
        </button>
        {arrows && <button type="button" aria-label="روز بعد" onClick={() => onChange(addDays(value, 1))} className={arrow}><ChevronLeft size={18} /></button>}
      </div>
      {open && <div className="border-t border-line p-3"><MonthGrid month={month} onMonth={setMonth} value={value} min={min} onPick={(d) => { onChange(d); setOpen(false); }} /></div>}
    </div>
  );
}
