// FOUNDATION — the heading of every panel page: the first word bold, the rest light.
import type { ReactNode } from "react";

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  const [first, ...rest] = title.split(" ");
  return (
    <div className="page-in mb-6 flex flex-wrap items-end gap-x-4 gap-y-3 lg:mb-8">
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] leading-[1.6] text-ink md:text-[36px]">
          <b className="font-extrabold">{first}</b>
          {rest.length > 0 && <span className="font-light"> {rest.join(" ")}</span>}
        </h1>
        {sub && <p className="max-w-2xl text-[13px] leading-6 text-ink3 md:text-[14px]">{sub}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{actions}</div>}
    </div>
  );
}
