"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { CalendarCheck, CalendarDays, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "./BrandMark";

// The free plan's whole menu. Everything else about the salon lives behind «سالن من».
const ITEMS = [
  { href: "/dashboard", label: "امروز", icon: CalendarCheck, also: [] as string[] },
  { href: "/calendar", label: "تقویم", icon: CalendarDays, also: [] },
  { href: "/customers", label: "مشتریان", icon: Users, also: [] },
  { href: "/salon", label: "سالن من", icon: Store, also: ["/services", "/staff", "/settings", "/support"] },
];

export function SimpleShell({ salonName, needsServices, children }: { salonName: string; needsServices?: boolean; children: ReactNode }) {
  const path = usePathname();
  const on = (i: (typeof ITEMS)[number]) => [i.href, ...i.also].some((h) => path === h || path.startsWith(h + "/"));
  const inside = ITEMS[3].also.some((h) => path === h || path.startsWith(h + "/"));

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 border-l border-line px-3 py-4 lg:block">
        <div className="flex items-center gap-2.5 px-2 pb-6"><BrandMark size={36} /><span className="min-w-0 truncate text-[14px] font-extrabold">{salonName}</span></div>
        <nav aria-label="منوی اصلی" className="space-y-1">
          {ITEMS.map((i) => <Link key={i.href} href={i.href} aria-current={on(i) ? "page" : undefined} className={clsx("flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-bold", on(i) ? "bg-rosesoft text-rosedeep" : "text-ink2 hover:bg-surface2")}><i.icon size={19} />{i.label}</Link>)}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-line bg-bg px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)] lg:hidden">
          <BrandMark size={34} /><span className="min-w-0 truncate text-[14px] font-extrabold">{salonName}</span>
        </header>
        <main className="mx-auto max-w-3xl px-4 pt-5 pb-[calc(6.5rem+var(--safe-b))] lg:px-8 lg:py-8">
          {inside && <Link href="/salon" className="mb-4 inline-flex min-h-10 items-center rounded-xl text-[13px] font-bold text-rose">→ سالن من</Link>}
          {needsServices && !path.startsWith("/services") && (
            <Link href="/onboarding" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose px-5 py-4 text-sm"><span>اول خدمات و قیمت‌هایتان را وارد کنید.</span><b className="text-rosedeep">افزودن خدمات ←</b></Link>
          )}
          <div key={path} className="page-in">{children}</div>
        </main>
        <nav aria-label="منوی اصلی" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg pb-[var(--safe-b)] lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
            {ITEMS.map((i) => (
              <li key={i.href}><Link href={i.href} aria-current={on(i) ? "page" : undefined} className={clsx("press flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl text-[11.5px] font-bold", on(i) ? "bg-rosesoft text-rosedeep" : "text-ink3")}><i.icon size={21} />{i.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
