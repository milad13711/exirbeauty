"use client";
import { crm, type CustomerRow } from "@/lib/crmApi";
import { normalizePhone } from "@/lib/similar";

export type Matches = { same: CustomerRow | null; similar: CustomerRow[] };

/** null = nobody like this on file, safe to create. */
export async function findDuplicates(name: string, phone: string): Promise<Matches | null> {
  const m = await crm.matchCustomer({ name: name.trim(), phone: normalizePhone(phone) });
  return m.same || m.similar.length ? m : null;
}

/**
 * «You already have this person.» The same phone is always the same customer, so there is no "create anyway" for it;
 * a merely similar name or number can be overruled.
 */
export function DuplicateCheck({ matches, onPick, onNew }: { matches: Matches; onPick: (c: CustomerRow) => void; onNew: () => void }) {
  const { same, similar } = matches;
  // restore is a no-op for a live record and brings an archived one back untouched
  const pick = async (c: CustomerRow) => onPick(await crm.restoreCustomer(c.id));
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-amber bg-ambersoft p-3 text-sm">
      <p className="font-bold">{same ? `این شماره را قبلاً با نام «${same.name}» ثبت کرده‌اید.` : "شبیه این مشتری قبلاً ثبت شده است. همین است؟"}</p>
      {(same ? [same] : similar).map((c) => (
        <button key={c.id} type="button" onClick={() => void pick(c)} className="press flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-surface px-3 text-right">
          <span><b>{c.name}</b> <bdi dir="ltr" className="text-xs text-ink3">{c.phone}</bdi></span><b className="shrink-0 text-xs text-rose">ادامه با همین</b>
        </button>
      ))}
      {!same && <button type="button" onClick={onNew} className="min-h-10 w-full cursor-pointer text-xs font-bold text-ink2 underline">نه، مشتری دیگری است</button>}
    </div>
  );
}
