"use client";
import clsx from "clsx";
import type { Style } from "@/lib/crmApi";
import { faNum, toman } from "@/lib/fmt";

export const styleExtra = (s: Style) => [s.priceDelta ? `+${toman(s.priceDelta)}` : "", s.durationDelta ? `+${faNum(s.durationDelta)} دقیقه` : ""].filter(Boolean).join(" · ") || "بدون هزینه‌ی اضافه";

/** The sample looks of one service as tappable pictures; tapping the chosen one again clears it. */
export function StylePicker({ styles, value, onChange }: { styles: Style[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {styles.map((s) => (
        <button key={s.id} type="button" aria-pressed={value === s.id} onClick={() => onChange(value === s.id ? "" : s.id)} className={clsx("cursor-pointer overflow-hidden rounded-xl border text-right", value === s.id ? "border-rose ring-2 ring-rose" : "border-line")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.url} alt={s.title} loading="lazy" className="aspect-square w-full object-cover" />
          <span className="block px-2 py-1.5"><b className="block truncate text-[12px]">{s.title}</b><span className="text-[11px] text-ink3">{styleExtra(s)}</span></span>
        </button>
      ))}
    </div>
  );
}
