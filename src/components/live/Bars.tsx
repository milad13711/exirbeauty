import { JALALI_MONTHS } from "@/lib/jalali";
import { faNum } from "@/lib/fmt";

/** "1405-10" → "دی ۱۴۰۵" */
export const monthName = (key: string) => { const [y, m] = key.split("-").map(Number); return `${JALALI_MONTHS[m - 1]} ${faNum(y)}`; };

/** Horizontal bars with the figure written out, so it reads on a phone and without colour. */
export function Bars({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="mt-3 space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-2 text-xs">
          <span className="truncate text-ink2">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-surface2"><span className="block h-full rounded-full bg-rose" style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} /></span>
          <b className="text-left">{r.text}</b>
        </li>
      ))}
    </ul>
  );
}
