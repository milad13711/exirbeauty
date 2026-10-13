"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "./ui";

// An in-app replacement for window.confirm(): styled like the rest of the app, RTL, keyboard friendly, and awaitable.
type Pending = { message: string; danger: boolean; resolve: (ok: boolean) => void } | null;
let pending: Pending = null;
const listeners = new Set<() => void>();
const set = (p: Pending) => { pending = p; listeners.forEach((l) => l()); };
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/** `if (await ask("…حذف شود؟")) …` */
export function ask(message: string, opts: { danger?: boolean } = {}): Promise<boolean> {
  if (pending) pending.resolve(false);
  return new Promise((resolve) => set({ message, danger: opts.danger ?? true, resolve }));
}

export function ConfirmHost() {
  const p = useSyncExternalStore(subscribe, () => pending, () => null);
  useEffect(() => {
    if (!p) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [p]);
  if (!p) return null;
  function close(ok: boolean) { const cur = pending; set(null); cur?.resolve(ok); }
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" aria-label="تأیید" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-t-[22px] bg-surface p-5 shadow-[var(--shadow-pop)] sm:rounded-[22px]">
        <p className="text-[15px] leading-7 text-ink">{p.message}</p>
        <div className="mt-5 flex gap-2">
          <Button autoFocus className={`flex-1 ${p.danger ? "!bg-none !bg-danger" : ""}`} onClick={() => close(true)}>تأیید</Button>
          <Button variant="ghost" className="flex-1" onClick={() => close(false)}>انصراف</Button>
        </div>
      </div>
    </div>
  );
}
