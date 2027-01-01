import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sparkle } from "@/design/decor";

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...p} className={clsx("min-w-0 rounded-card border border-line bg-surface shadow-[var(--shadow-card)]", className)}>
      {children}
    </section>
  );
}

export function CardHead({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3.5 [.p-4>&]:p-0 [.p-5>&]:p-0 [.p-6>&]:p-0">
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-2 text-[16.5px] font-bold text-ink">{title}</h3>
        {hint && <p className="mt-0.5 text-xs leading-5 text-ink3">{hint}</p>}
      </div>
      {action}
    </header>
  );
}

const tones = {
  rose: "bg-rosesoft text-rosedeep",
  gold: "bg-goldsoft text-gold",
  sage: "bg-sagesoft text-sage",
  amber: "bg-ambersoft text-amber",
  danger: "bg-dangersoft text-danger",
  sky: "bg-skysoft text-sky",
  neutral: "bg-surface2 text-ink2",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11px] font-bold", tones[tone], className)}>
      {children}
    </span>
  );
}

export const btn = {
  base: "press inline-flex min-h-control cursor-pointer items-center justify-center gap-1.5 rounded-control px-5 py-2 text-[13.5px] font-bold disabled:cursor-not-allowed disabled:opacity-50",
  primary: "btn-primary",
  soft: "bg-rosesoft text-rosedeep hover:brightness-95",
  ghost: "btn-glass hover:opacity-80",
} as const;

export function Button({ variant = "primary", size, loading, className, children, ...p }: { variant?: "primary" | "ghost" | "soft"; size?: "sm"; loading?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} disabled={p.disabled || loading} aria-busy={loading || undefined} className={clsx(btn.base, btn[variant], size === "sm" && "!min-h-control-sm", className)}>
      {loading && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-l-transparent" />}
      {children}
    </button>
  );
}

/** An occasional action (never a big or dashed box): «+ حساب جدید». */
export function TextButton({ tone = "rose", className, children, ...p }: { tone?: "rose" | "muted" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={clsx("min-h-control-sm cursor-pointer text-[13px] font-bold disabled:cursor-not-allowed disabled:opacity-50", tone === "rose" ? "text-rose" : "text-ink3 hover:text-danger", className)}>{children}</button>;
}

export function EmptyState({ children, icon, action }: { children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-9 text-center">
      <span aria-hidden className="orb grid size-16 place-items-center rounded-full">{icon ?? <Sparkle size={22} />}</span>
      <p className="max-w-sm text-[13.5px] leading-7 text-ink2">{children}</p>
      {action}
    </div>
  );
}

export function LinkButton({ href, variant = "primary", className, children }: { href: string; variant?: "primary" | "ghost" | "soft"; className?: string; children: ReactNode }) {
  return <Link href={href} className={clsx(btn.base, btn[variant], className)}>{children}</Link>;
}

export { Avatar } from "./Avatar";

export function Stat({ label, value, sub, tone = "neutral", icon }: { label: string; value: string; sub?: string; tone?: Tone; icon?: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-semibold leading-5 text-ink2">{label}</p>
        {icon && <span className={clsx("grid size-8 shrink-0 place-items-center rounded-lg border border-current/20 !bg-transparent", tones[tone])}>{icon}</span>}
      </div>
      <p className="numeral mt-3 text-[26px] text-ink sm:text-[32px]">{value}</p>
      {sub && <p className="mt-2 border-t border-line pt-2 text-[11.5px] leading-5 text-ink3">{sub}</p>}
    </Card>
  );
}

export { PageHeader as PageTitle } from "@/design/PageHeader";

export const tierTone: Record<string, Tone> = { VIP: "rose", "طلایی": "gold", "نقره‌ای": "neutral", "برنزی": "amber" };

export const fieldCls = "min-h-control w-full rounded-control border border-line bg-surface px-3.5 py-2 text-[length:var(--field-font)] text-ink outline-none transition-shadow placeholder:text-ink3 disabled:cursor-not-allowed disabled:bg-surface2 disabled:text-ink3 aria-[invalid=true]:border-danger focus:border-rose focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--rose)_14%,transparent)]";

/** Fields side by side: the number of columns follows the room available. */
export function FormGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("form-grid", className)}>{children}</div>;
}

/** The buttons at the end of a form: full width on phones, their natural size on larger screens. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="form-wide flex gap-2 pt-1 [&>*]:flex-1 sm:[&>*]:flex-none">{children}</div>;
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line">{children}</ul>;
}

/** One row: picture, title with a line under it, and something at the end. */
export function ListRow({ href, lead, title, sub, end }: { href?: string; lead?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode }) {
  const cls = "flex min-h-row items-center gap-3 px-4 py-2.5 lg:px-5";
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1"><b className="block truncate text-sm">{title}</b>{sub && <span className="block truncate text-xs text-ink3">{sub}</span>}</span>
      {end && <span className="flex shrink-0 items-center gap-2">{end}</span>}
    </>
  );
  return <li>{href ? <Link href={href} className={clsx(cls, "hover:bg-surface2/60")}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
}

export function Field({ label, hint, error, wide, children }: { label: string; hint?: string; error?: string; /** Takes the whole row of a FormGrid. */ wide?: boolean; children: ReactNode }) {
  return (
    <label className={clsx("block min-w-0", wide && "form-wide")}>
      <span className="mb-1.5 block text-xs font-bold text-ink2">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-danger">{error}</span> : hint && <span className="mt-1 block text-xs text-ink3">{hint}</span>}
    </label>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={clsx("relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors", on ? "bg-[image:var(--grad-rose)]" : "bg-line")}>
      <span className={clsx("absolute top-0.5 size-6 rounded-full bg-white shadow-sm transition-all", on ? "right-0.5" : "right-[22px]")} />
    </button>
  );
}

/** Switches between the views of one screen; scrolls sideways on narrow phones. */
export function Tabs<K extends string>({ items, value, onChange, className, side }: { items: readonly (readonly [K, ReactNode])[]; value: K; onChange: (k: K) => void; className?: string; /** a column beside the content on wide screens */ side?: boolean }) {
  return (
    <div role="tablist" className={clsx("mb-4 flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface2 p-1 [scrollbar-width:none] sm:w-fit", side && "lg:sticky lg:top-20 lg:w-full lg:flex-col lg:rounded-card lg:p-2", className)}>
      {items.map(([k, l]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={clsx("press min-h-control-sm flex-1 cursor-pointer whitespace-nowrap rounded-full px-4 text-[13px] font-bold sm:flex-none", side && "lg:min-h-control lg:w-full lg:text-right", value === k ? "nav-on" : "text-ink2 hover:bg-surface hover:text-ink")}>{l}</button>
      ))}
    </div>
  );
}

export type Column<T> = { head: ReactNode; cell: (row: T) => ReactNode; className?: string };

/** A list that is a real table on a wide screen and stacked rows on a phone. */
export function DataTable<T>({ rows, columns, keyOf, mobile, onRow }: { rows: T[]; columns: Column<T>[]; keyOf: (row: T) => string; mobile: (row: T) => ReactNode; onRow?: (row: T) => void }) {
  return (
    <>
      <div className="divide-y divide-line lg:hidden">{rows.map((r) => <div key={keyOf(r)}>{mobile(r)}</div>)}</div>
      <table className="hidden w-full border-collapse text-right text-[13.5px] lg:table">
        <thead>
          <tr className="border-y border-line text-[11.5px] text-ink3">
            {columns.map((c, i) => <th key={i} className={clsx("px-5 py-2.5 text-right font-bold", c.className)}>{c.head}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={keyOf(r)} onClick={onRow ? () => onRow(r) : undefined} className={clsx("transition-colors hover:bg-surface2", onRow && "cursor-pointer")}>
              {columns.map((c, i) => <td key={i} className={clsx("min-h-row px-5 py-3 align-middle", c.className)}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
