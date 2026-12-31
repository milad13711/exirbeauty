"use client";
// FOUNDATION — the one "choose from a list" field. Looks and opens like DateField, on every browser.
import { useState } from "react";
import clsx from "clsx";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";

export type PickerOption = { value: string; label: string; hint?: string; end?: string; group?: string };

export function Picker({ options, value, onChange, icon: Icon, placeholder = "انتخاب کنید…", label, empty = "موردی نیست." }: {
  options: PickerOption[]; value: string; onChange: (v: string) => void; icon?: LucideIcon; placeholder?: string; label: string; empty?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find((o) => o.value === value);
  const shown = q.trim() ? options.filter((o) => `${o.label} ${o.group ?? ""}`.includes(q.trim())) : options;
  const groups = [...new Set(shown.map((o) => o.group ?? ""))];
  const choose = (v: string) => { onChange(v); setOpen(false); setQ(""); };

  return (
    <div className={clsx("rounded-control border bg-surface", open ? "border-rose" : "border-line")} onKeyDown={(e) => { if (open && e.key === "Escape") { e.stopPropagation(); setOpen(false); } }}>
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-control w-full cursor-pointer items-center gap-2.5 px-3.5 text-right text-[14px]">
        {Icon && <Icon size={16} className="shrink-0 text-rose" />}
        <span className={clsx("min-w-0 flex-1 truncate", current ? "font-bold" : "text-ink3")}>{current?.label ?? placeholder}</span>
        {current?.end && <span className="shrink-0 text-[12.5px] text-ink3">{current.end}</span>}
        <ChevronDown size={16} className={clsx("shrink-0 text-ink3 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-line p-1.5">
          {options.length > 7 && (
            <label className="relative mb-1.5 block">
              <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink3" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label={`جستجو در ${label}`} placeholder="جستجو…" className="min-h-control-sm w-full rounded-full border border-line bg-surface2 pr-9 pl-3 text-[length:var(--field-font)] outline-none focus:border-rose" />
            </label>
          )}
          <div role="listbox" aria-label={label} className="scroll-thin max-h-64 overflow-y-auto">
            {groups.map((g) => (
              <div key={g}>
                {g && groups.length > 1 && <p className="px-2.5 pt-2 pb-1 text-[11px] font-bold text-gold">{g}</p>}
                {shown.filter((o) => (o.group ?? "") === g).map((o) => (
                  <button key={o.value} type="button" role="option" aria-selected={o.value === value} onClick={() => choose(o.value)} className={clsx("flex min-h-control w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-right text-[14px]", o.value === value ? "bg-rosesoft text-rosedeep" : "hover:bg-surface2")}>
                    <span className="min-w-0 flex-1"><b className="block truncate">{o.label}</b>{o.hint && <span className="block truncate text-[12px] text-ink3">{o.hint}</span>}</span>
                    {o.end && <span className="shrink-0 text-[12.5px] font-bold">{o.end}</span>}
                    <Check size={15} aria-hidden className={clsx("shrink-0", o.value !== value && "invisible")} />
                  </button>
                ))}
              </div>
            ))}
            {!shown.length && <p className="px-3 py-4 text-center text-[13px] text-ink3">{empty}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
