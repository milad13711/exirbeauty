"use client";
// FOUNDATION — the one month grid: every calendar in the app draws its days here.
import clsx from "clsx";
import type { ReactNode } from "react";
import { monthLength } from "@/lib/jalali";
import { jalaliToYmd } from "@/lib/jalali";
import { addDays, faDate, faNum, todayLocal, weekdayOf } from "@/lib/fmt";

export const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const HOLIDAY = 6; // Friday
export const dayCell = (on: boolean) => clsx("relative mx-auto flex aspect-square w-full max-w-12 cursor-pointer flex-col items-center justify-center rounded-full text-[14px] disabled:cursor-default disabled:opacity-30", on ? "bg-ink font-bold text-surface" : "enabled:bg-surface/70 hover:bg-surface");

export function DayGrid({ jy, jm, value, min, onPick, note, mark, label }: {
  jy: number; jm: number; value: string; min?: string; onPick: (ymd: string) => void;
  /** Small content under the number (e.g. how many bookings). */
  note?: (ymd: string, selected: boolean) => ReactNode;
  /** Corner icon (e.g. a birthday cake). */
  mark?: (ymd: string, selected: boolean) => ReactNode;
  label?: (ymd: string) => string | undefined;
}) {
  const first = jalaliToYmd(jy, jm, 1), today = todayLocal();
  return (
    <div className="grid grid-cols-7 gap-1 text-center">
      {WEEKDAYS.map((d) => <span key={d} className="pb-1 text-[11px] text-ink3">{d}</span>)}
      {Array.from({ length: monthLength(jy, jm) }, (_, i) => {
        const d = addDays(first, i), on = d === value, extra = label?.(d);
        return (
          <button key={d} type="button" aria-label={extra ? `${faDate.full(d)} · ${extra}` : faDate.full(d)} title={extra} aria-pressed={on} disabled={!!min && d < min} onClick={() => onPick(d)}
            style={i === 0 ? { gridColumnStart: weekdayOf(first) + 1 } : undefined}
            className={clsx(dayCell(on), !on && (d === today ? "orb font-bold" : weekdayOf(d) === HOLIDAY && "text-danger"))}>
            {mark?.(d, on)}
            {faNum(i + 1)}
            {note?.(d, on)}
          </button>
        );
      })}
    </div>
  );
}
