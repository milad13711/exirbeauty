"use client";
import { useState } from "react";
import clsx from "clsx";
import { fieldCls, TextButton } from "@/components/ui";
import { fmtMin } from "@/lib/fmt";
import type { Availability } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import { ErrorNote, Spinner } from "./ui";

export type Slot = { staffId: string; startMin: number };

const QUARTERS = Array.from({ length: (23 - 7) * 4 }, (_, i) => 7 * 60 + i * 15);

/** Free start times from the availability API, grouped by staff. `manual` adds a free-form time field (walk-ins). */
export function SlotPicker({ load, deps, value, onChange, manual }: { load: () => Promise<Availability>; deps: unknown[]; value: Slot | null; onChange: (s: Slot | null) => void; manual?: boolean }) {
  const q = useQuery(load, deps);
  const [custom, setCustom] = useState(false);
  if (q.loading && !q.data) return <Spinner label="در حال بررسی ساعت‌های خالی…" />;
  if (q.error) return <ErrorNote message={errorText(q.error)} onRetry={q.reload} />;
  const groups = q.data?.staff ?? [];
  const any = groups.some((g) => g.starts.length);

  return (
    <div className="space-y-3">
      {!groups.length && <p className="text-sm text-ink3">متخصصی برای این خدمت تعریف نشده است.</p>}
      {groups.map((g) => (
        <div key={g.staffId}>
          {groups.length > 1 && <p className="mb-1.5 text-xs font-bold text-ink2">{g.name}</p>}
          {g.starts.length ? (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {g.starts.map((s) => {
                const on = value?.staffId === g.staffId && value.startMin === s;
                return <button key={s} type="button" aria-pressed={on} onClick={() => { setCustom(false); onChange({ staffId: g.staffId, startMin: s }); }} className={clsx("min-h-10 cursor-pointer rounded-xl border text-[13.5px] font-bold tabular-nums", on ? "border-rose bg-rose text-white" : "border-line text-ink2 hover:bg-surface2")}>{fmtMin(s)}</button>;
              })}
            </div>
          ) : <p className="text-xs text-ink3">در این روز وقت خالی ندارد{manual ? "؛ با «ساعت دیگر» می‌توانید خارج از برنامه ثبت کنید" : ""}.</p>}
        </div>
      ))}
      {groups.length > 0 && !any && <p className="text-sm text-ink3">برای این روز هیچ وقت خالی‌ای نیست؛ روز دیگری را امتحان کنید.</p>}
      {manual && groups.length > 0 && (custom ? (
        // walk-ins: any quarter hour, for the specialist picked above (or the first one)
        <select autoFocus aria-label="ساعت دلخواه" defaultValue="" onChange={(e) => onChange({ staffId: value?.staffId ?? groups[0].staffId, startMin: +e.target.value })} className={fieldCls}>
          <option value="" disabled>ساعت دلخواه…</option>
          {QUARTERS.map((m) => <option key={m} value={m}>{fmtMin(m)}</option>)}
        </select>
      ) : <TextButton onClick={() => setCustom(true)}>ساعت دیگر</TextButton>)}
    </div>
  );
}
