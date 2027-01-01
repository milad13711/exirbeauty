"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { pageWidth } from "@/design/layout";
import { Bell, Blocks, CalendarDays, Ellipsis, LifeBuoy, LogIn, LogOut, Search, Bolt as Settings, Users, X, Wallet } from "lucide-react";
import { HomeIcon } from "@/design/icons";
import { navGroups } from "./nav";
import { moduleActive, moduleAvailable, moduleForPath, MODULES } from "@/lib/modules";
import { Avatar } from "./Avatar";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";
import { faDate, todayLocal } from "@/lib/fmt";
import { actions, useDB } from "@/lib/db";
import { ops } from "@/lib/ops";
import { fa } from "@/lib/fa";
import { crm } from "@/lib/crmApi";
import { useEntitlements } from "@/lib/entitlements";
import { OccasionTheme } from "@/components/live/Occasions";
import { SimpleShell } from "./SimpleShell";
import { PushButton } from "./live/PushButton";
import { Spinner } from "./live/ui";
import { useQuery } from "@/lib/useQuery";
import { MessageSquareText } from "lucide-react";
import { dayInfo } from "@/lib/dates";
import { Logo } from "@/design/Logo";

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const db = useDB();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState(false);
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  // A tap or Escape anywhere outside closes the open header list.
  useEffect(() => {
    if (!bell && !menu) return;
    const close = () => { setBell(false); setMenu(false); };
    const down = (e: PointerEvent) => { if (!(e.target as Element).closest("[data-pop]")) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [bell, menu]);
  const ent = useEntitlements();
  // Real entitlements when signed in to a salon; the prototype's local state otherwise.
  const modActive = (id: string) => (ent.live ? ent.isActive(id) || !ent.get(id) : moduleActive(db, id));
  const moreCount = ent.live ? ent.data!.modules.filter((m) => m.available && !m.installed).length : MODULES.filter((m) => moduleAvailable(db, m.id) && !db.modules.installed.includes(m.id)).length;
  // Real SMS credit; null when signed out or the salon has no SMS module (the chip then simply doesn't show).
  // Re-read on every page change and after anything that spends or adds credit, so the chip never shows a stale figure.
  const smsQ = useQuery(() => crm.smsAccount().catch(() => null), [path]);
  const sms = smsQ.data;
  const notices = useQuery(() => (ent.live ? crm.notifications().catch(() => null) : Promise.resolve(null)), [path, ent.live]);
  const reloadSms = smsQ.reload, reloadNotices = notices.reload;
  useEffect(() => {
    const onSms = () => void reloadSms();
    window.addEventListener("sms-changed", onSms);
    const t = setInterval(() => { void reloadNotices(); void reloadSms(); }, 60_000);
    return () => { window.removeEventListener("sms-changed", onSms); clearInterval(t); };
  }, [reloadSms, reloadNotices]);
  const smsOn = !!sms;
  const acc = { balance: sms?.balance ?? 0 };
  const low = !!sms?.low;
  // With a real session the header shows the real salon, user and alerts; the prototype's local data only stands in for the demo.
  const live = ent.live;
  const salonName = ent.tenant?.name ?? db.salon.name;
  const salonCity = ent.tenant ? ent.tenant.city : db.salon.city;
  const userName = ent.me?.name ?? db.session?.name ?? db.users.find((u) => u.roleId === "r1")?.name ?? "مدیر سالن";
  const alerts = useQuery(() => (live && ent.me?.role !== "STAFF" ? crm.dashboard().catch(() => null) : Promise.resolve(null)), [live, ent.me?.role]).data;
  // A brand-new salon has no services yet: nudge the owner to enter their menu and prices (onboarding) before anything else.
  const noServices = useQuery(() => (live && ent.me?.role === "OWNER" ? crm.services().then((r) => r.length === 0).catch(() => false) : Promise.resolve(false)), [live, ent.me?.role, path === "/services"]).data;
  type Note = { id: string; title: string; body: string; href: string; read: boolean; when: string };
  const liveNotes: Note[] = alerts ? [
    alerts.opportunities.pendingAppointments ? { id: "pending", title: "نوبت منتظر تأیید", body: `${fa(alerts.opportunities.pendingAppointments)} نوبت منتظر تأیید شماست`, href: "/calendar?pending=1", read: false, when: "امروز" } : null,
    alerts.opportunities.debt ? { id: "debt", title: "بدهی وصول‌نشده", body: `${fa(alerts.opportunities.debt.toLocaleString("en-US"))} تومان بدهی مشتریان`, href: "/cashier?tab=debts", read: false, when: "امروز" } : null,
    alerts.opportunities.inactiveCustomers ? { id: "inactive", title: "مشتریان غیرفعال", body: `${fa(alerts.opportunities.inactiveCustomers)} مشتری بیش از ۴۵ روز مراجعه نکرده‌اند`, href: "/campaigns", read: false, when: "امروز" } : null,
    low ? { id: "sms", title: "اعتبار پیامک کم است", body: "یادآوری‌ها و پیام‌های خودکار با اتمام اعتبار متوقف می‌شوند", href: "/sms?tab=credit", read: false, when: "امروز" } : null,
  ].filter((n): n is Note => !!n) : [];
  for (const n of notices.data?.items.slice(0, 5) ?? []) liveNotes.unshift({ id: n.id, title: n.title, body: n.body, href: n.href || "/notifications", read: !!n.readAt, when: faDate.full(n.createdAt.slice(0, 10)) });
  const notifs: Note[] = live ? liveNotes : db.notifications.filter((n) => n.audience === "salon").map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href, read: n.read, when: n.day === 0 ? "امروز" : dayInfo(n.day).short }));
  const unread = notifs.filter((n) => !n.read).length;
  const [q, setQ] = useState("");
  const search = (v: string) => { if (!v.trim()) return; setFind(false); router.push(`/customers?q=${encodeURIComponent(v.trim())}`); };
  const [hideLow, setHideLow] = useState(() => { try { return typeof window !== "undefined" && sessionStorage.getItem("hide-sms-low") === "1"; } catch { return false; } });
  async function logout() {
    setMenu(false); setOpen(false);
    await crm.logout().catch(() => {});
    actions.logout();
    router.push("/login");
  }
  useEffect(() => { if (db.session?.role === "staff") router.replace("/my"); }, [db.session, router]);
  const active = (h: string) => (h === "/staff" ? path === "/staff" : path.startsWith(h));

  // Wait for the plan before drawing a menu, so a free salon never sees the full one flash by.
  if (ent.loading) return <Spinner />;
  if (ent.simple) return <SimpleShell salonName={salonName} needsServices={!!noServices}>{children}</SimpleShell>;

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <BrandMark size={40} />
        <div className="min-w-0 leading-tight">
          <Logo height={24} />
          <p className="truncate text-[11px] text-ink3">{salonName}{salonCity ? ` · ${salonCity}` : ""}</p>
        </div>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto px-3 pb-6">
        {navGroups.map((g) => ({ ...g, items: g.items.filter((it) => { const m = moduleForPath(it.href); return !m || modActive(m.id); }) })).filter((g) => g.items.length).map((g) => (
          <div key={g.title} className="mb-4">
            <p className="px-3.5 pb-1.5 text-[11px] font-medium text-ink3">{g.title}</p>
            {g.items.map((it) => {
              const Icon = it.icon;
              const on = active(it.href);
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setOpen(false)}
                  className={clsx(
                    "flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-[13.5px] transition-colors",
                    on ? "nav-on" : "text-ink2 hover:bg-surface",
                  )}
                >
                  <Icon size={17} />
                  <span className="flex-1">{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
        <Link href="/modules" onClick={() => setOpen(false)} className={clsx("mt-2 flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-[13px] transition-colors", path.startsWith("/modules") ? "nav-on" : "text-ink2 hover:bg-surface")}><Blocks size={17} />ماژول‌ها{moreCount > 0 && <span className="mr-auto rounded-full bg-rose px-1.5 text-[10px] font-bold text-white">{fa(moreCount)}</span>}</Link>
        <Link href="/support" onClick={() => setOpen(false)} className={clsx("flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-[13px] transition-colors", path.startsWith("/support") ? "nav-on" : "text-ink2 hover:bg-surface")}><LifeBuoy size={17} />پشتیبانی</Link>
        <Link href="/settings" onClick={() => setOpen(false)} className={clsx("flex items-center gap-2.5 rounded-full px-3.5 py-2.5 text-[13px] transition-colors", path.startsWith("/settings") ? "nav-on" : "text-ink2 hover:bg-surface")}><Settings size={17} />تنظیمات سالن</Link>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <OccasionTheme />
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 side border-l border-[var(--hair)] lg:block">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="بستن" className="fade-in absolute inset-0 bg-plum/55 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="sheet-in absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[28px] bg-bg shadow-[var(--shadow-pop)]">
            <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line" />
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={db.session?.name ?? db.users.find((u) => u.roleId === "r1")?.name ?? "مدیر سالن"} size={40} />
                <div className="leading-tight"><p className="text-sm font-extrabold">{db.salon.name}</p><p className="text-[11px] text-ink3">{db.session?.name ?? "وارد نشده‌اید"}</p></div>
              </div>
              <button aria-label="بستن" className="grid size-10 cursor-pointer place-items-center rounded-full bg-surface2" onClick={() => setOpen(false)}><X size={18} /></button>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-4 pb-6">
              {navGroups.map((g) => ({ ...g, items: g.items.filter((it) => { const m = moduleForPath(it.href); return !m || modActive(m.id); }) })).filter((g) => g.items.length).map((g) => (
                <div key={g.title} className="mt-4">
                  <p className="px-1 pb-2 text-[11.5px] font-bold text-ink3">{g.title}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {g.items.map((it) => { const Icon = it.icon; const on = active(it.href); return (
                      <Link key={it.href} href={it.href} onClick={() => setOpen(false)} className={clsx("press flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-center", on ? "bg-rosesoft text-rosedeep" : "bg-surface shadow-[var(--shadow-card)] text-ink2")}>
                        <span className={clsx("grid size-10 place-items-center rounded-xl", on ? "bg-[image:var(--grad-rose)] text-white" : "bg-surface2 text-rose")}><Icon size={19} /></span>
                        <span className="line-clamp-2 min-h-8 w-full text-[11px] font-semibold leading-4">{it.label}</span>
                      </Link>); })}
                  </div>
                </div>
              ))}
              <div className="mt-5 grid grid-cols-3 gap-2">
                <Link href="/modules" onClick={() => setOpen(false)} className="press relative flex flex-col items-center gap-1.5 rounded-2xl bg-[image:var(--grad-plum)] px-2 py-3.5 text-[11.5px] font-bold text-white"><Blocks size={19} />ماژول‌ها{moreCount > 0 && <span className="absolute left-2 top-2 rounded-full bg-rose px-1.5 text-[10px]">{fa(moreCount)}</span>}</Link>
                <Link href="/support" onClick={() => setOpen(false)} className="press flex flex-col items-center gap-1.5 rounded-2xl bg-surface px-2 py-3.5 text-[11.5px] font-bold text-ink2 shadow-[var(--shadow-card)]"><LifeBuoy size={19} className="text-rose" />پشتیبانی</Link>
                <Link href="/settings" onClick={() => setOpen(false)} className="press flex flex-col items-center gap-1.5 rounded-2xl bg-surface px-2 py-3.5 text-[11.5px] font-bold text-ink2 shadow-[var(--shadow-card)]"><Settings size={19} className="text-rose" />تنظیمات</Link>
              </div>
              <div className="mt-4"><ThemeToggle compact /></div>
              {(live || db.session) && <button onClick={() => void logout()} className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl text-sm font-bold text-danger"><LogOut size={16} />خروج از حساب</button>}
            </div>
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="glass sticky top-0 z-30 flex items-center gap-2.5 border-b border-[var(--hair)] px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)] lg:px-8">
          <Link href="/dashboard" className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
            <BrandMark size={36} />
            <span className="min-w-0 leading-tight"><span className="block truncate text-[14px] font-extrabold">{salonName}</span><span className="block text-[10.5px] text-ink3">اکس بیوتی</span></span>
          </Link>
          <label className="relative hidden max-w-md flex-1 lg:block">
            <Search size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search(q)} aria-label="جستجوی مشتری" placeholder="جستجوی مشتری با نام یا شماره… (Enter)" className="min-h-10 w-full rounded-full border border-line bg-surface py-2 pr-10 pl-3 text-sm outline-none placeholder:text-ink3 focus:border-rose" />
          </label>
          <button aria-label="جستجو" className="icon-btn grid size-11 cursor-pointer place-items-center rounded-full text-ink2 lg:hidden" onClick={() => setFind(!find)}><Search size={19} /></button>
          {smsOn && (
            <Link href="/sms?tab=credit" aria-label={`اعتبار پیامک: ${fa(acc.balance)}`} className={clsx("press flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold", acc.balance <= 0 ? "border-danger/40 bg-dangersoft text-danger" : low ? "border-amber/40 bg-ambersoft text-amber" : "border-line bg-surface text-ink2 hover:bg-surface2")}>
              <MessageSquareText size={15} /><span>{fa(acc.balance.toLocaleString("en-US").replace(/,/g, "٬"))}</span><span className="hidden font-medium sm:inline">پیامک</span>
            </Link>
          )}
          <span className="hidden text-xs text-ink2 md:block">{faDate.full(todayLocal())}</span>
          <div className="relative" data-pop>
            <button aria-label={`اعلان‌ها${unread ? `، ${fa(unread)} خوانده‌نشده` : ""}`} aria-expanded={bell} onClick={() => { if (!bell && notices.data?.unread) void crm.notificationsRead().then(() => reloadNotices()).catch(() => {}); setBell(!bell); setMenu(false); }} className="icon-btn relative grid size-11 cursor-pointer place-items-center rounded-full">
              <Bell size={19} className="text-ink2" />
              {unread > 0 && <span className="absolute -left-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-rose px-1 text-[10px] font-bold text-white">{fa(unread)}</span>}
            </button>
            {bell && (
              <div className="absolute left-0 top-11 z-50 w-80 max-w-[85vw] rounded-2xl border border-line bg-surface shadow-lg">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5"><b className="text-sm">اعلان‌ها</b>{unread > 0 && !live && <button onClick={() => ops.markAllRead("salon")} className="cursor-pointer text-xs font-semibold text-rose">همه خوانده شد</button>}</div>
                <ul className="max-h-80 overflow-y-auto">
                  {notifs.slice(0, 6).map((n) => <li key={n.id}><Link href={n.href} onClick={() => { if (!live) ops.markRead(n.id); setBell(false); }} className="flex items-start gap-2.5 px-4 py-3 hover:bg-surface2"><span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-line" : "bg-rose")} /><span className="min-w-0 flex-1"><b className="block text-[13px]">{n.title}</b><span className="line-clamp-2 text-xs text-ink2">{n.body}</span></span><span className="shrink-0 text-[10px] text-ink3">{n.when}</span></Link></li>)}
                  {!notifs.length && <li className="px-4 py-8 text-center text-xs text-ink3">اعلانی وجود ندارد.</li>}
                </ul>
                <div className="border-t border-line px-4 py-2.5"><PushButton /></div>
                <Link href="/notifications" onClick={() => setBell(false)} className="block border-t border-line px-4 py-2.5 text-center text-xs font-semibold text-rose">همه‌ی اعلان‌ها</Link>
              </div>
            )}
          </div>
          <div className="relative" data-pop>
            <button aria-label="منوی کاربر" aria-expanded={menu} onClick={() => { setMenu(!menu); setBell(false); }} className="orb cursor-pointer rounded-full p-[3px]"><Avatar name={userName} /></button>
            {menu && (
              <div className="absolute left-0 top-11 z-50 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
                <p className="truncate px-3 py-2 text-xs text-ink3">{live || db.session ? userName : "وارد نشده‌اید"}</p>
                <div className="px-1.5 pb-1.5"><ThemeToggle compact /></div>
                <Link href={live ? "/settings?tab=me" : "/settings?tab=پروفایل من"} onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface2"><Settings size={15} />پروفایل من</Link>
                <Link href="/settings?tab=profile" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface2"><Settings size={15} />تنظیمات</Link>
                {live || db.session ? (
                  <button onClick={() => void logout()} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-danger hover:bg-dangersoft"><LogOut size={15} />خروج</button>
                ) : (
                  <Link href="/login" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface2"><LogIn size={15} />ورود</Link>
                )}
              </div>
            )}
          </div>
        </header>
        {find && (
          <div className="fade-in border-b border-line/70 bg-bg px-4 py-2.5 lg:hidden">
            <label className="relative block"><Search size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink3" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search(q)} enterKeyHint="search" aria-label="جستجوی مشتری" placeholder="جستجوی مشتری با نام یا شماره…" className="min-h-11 w-full rounded-2xl border border-line bg-surface py-2 pr-10 pl-3 text-sm outline-none focus:border-rose" /></label>
          </div>
        )}
        <main className={clsx("mx-auto w-full px-4 pt-5 pb-[calc(6.5rem+var(--safe-b))] lg:px-8 lg:py-6", pageWidth(path))}>
          {low && !hideLow && !path.startsWith("/sms") && (
            <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-amber/40 bg-ambersoft px-4 py-3 text-sm">
              <MessageSquareText className="shrink-0 text-amber" size={20} />
              <p className="min-w-0 flex-1 basis-48">{acc.balance <= 0 ? "اعتبار پیامک شما تمام شده است" : `اعتبار پیامک شما فقط ${fa(acc.balance)} است`}؛ یادآوری نوبت و پیام‌های خودکار متوقف می‌شوند.</p>
              <Link href="/sms" className="rounded-xl bg-[image:var(--grad-rose)] px-4 py-2 text-[13px] font-bold text-white press">شارژ سریع</Link>
              <button aria-label="بستن هشدار" onClick={() => { setHideLow(true); try { sessionStorage.setItem("hide-sms-low", "1"); } catch {} }} className="grid size-8 cursor-pointer place-items-center rounded-full text-amber hover:bg-amber/10"><X size={15} /></button>
            </div>
          )}
          {noServices && !path.startsWith("/services") && (
            <Link href="/onboarding" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose/30 bg-rosesoft px-5 py-3 text-sm"><span>منوی خدمات و قیمت‌های خود را وارد کنید تا لینک رزرو آنلاین فعال شود.</span><b className="text-rosedeep">ساخت منوی خدمات ←</b></Link>
          )}
          {!live && !db.onboarded && (
            <Link href="/onboarding" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber/30 bg-ambersoft px-5 py-3 text-sm"><span>راه‌اندازی سالن هنوز کامل نشده است.</span><b className="text-amber">ادامه‌ی راه‌اندازی ←</b></Link>
          )}
          <div key={path} className="page-in">{children}</div>
        </main>
        <nav aria-label="ناوبری اصلی" className="tabbar fixed inset-x-0 bottom-0 z-40 pb-[var(--safe-b)] lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-5 px-2 pb-1.5">
            {[{ h: "/dashboard", l: "خانه", I: HomeIcon }, { h: "/calendar", l: "نوبت‌ها", I: CalendarDays }, { h: "/customers", l: "مشتریان", I: Users }, { h: "/cashier", l: "صندوق", I: Wallet }].map((t) => {
              const on = active(t.h);
              return (
                <li key={t.h}><Link href={t.h} aria-current={on ? "page" : undefined} className={clsx("press relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-bold", on ? "text-rose" : "text-ink3")}>
                  
                  <t.I size={22} />{t.l}
                </Link></li>
              );
            })}
            <li><button onClick={() => setOpen(true)} className="press flex min-h-[60px] w-full cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-bold text-ink3"><span className="relative"><Ellipsis size={22} />{moreCount > 0 && <span className="absolute -left-1 top-0 size-2 rounded-full bg-rose" />}</span>بیشتر</button></li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
