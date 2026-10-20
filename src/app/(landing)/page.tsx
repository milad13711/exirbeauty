import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BellRing, CalendarCheck, Check, ChevronDown, Flower2, Menu, MapPin, Minus, Sparkles, Star, X } from "lucide-react";
import clsx from "clsx";
import { cookies } from "next/headers";
import { prisma } from "@/server/db";
import { SESSION_COOKIE, panelFor, roleFromToken } from "@/lib/sessionRole";
import { COMPARE, FAQ, FUNNEL, PERKS } from "@/components/landing/content";
import { ThemeToggle } from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "اکسیر بیوتی | نرم‌افزار مدیریت و نوبت‌دهی آنلاین سالن زیبایی",
  description: "نوبت‌دهی آنلاین، پرونده‌ی زیبایی مشتری، یادآوری پیامکی، باشگاه مشتریان و صندوق سالن در یک پنل. رایگان شروع کنید؛ بدون کارت بانکی.",
};

const fa = (n: number) => n.toLocaleString("fa-IR");
const nav = [["#funnel", "امکانات"], ["#compare", "مقایسه"], ["#pricing", "تعرفه‌ها"], ["#faq", "سؤالات"]] as const;

async function catalog() {
  try {
    const [plans, modules] = await Promise.all([
      prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { modules: { select: { moduleId: true } } } }),
      prisma.module.findMany({ where: { enabled: true }, select: { id: true, name: true } }),
    ]);
    return { plans: plans.map((p) => ({ code: p.code, title: p.title, tagline: p.tagline, price: p.priceMonthly, staff: Number((p.limits as Record<string, unknown> | null)?.staff ?? 1), modules: p.modules.map((m) => m.moduleId) })), names: new Map(modules.map((m) => [m.id, m.name])) };
  } catch {
    return { plans: [], names: new Map<string, string>() };
  }
}

function CTA({ className, children = "شروع رایگان" }: { className?: string; children?: React.ReactNode }) {
  return <Link href="/signup" className={clsx("press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[image:var(--grad-gold)] px-6 text-[15px] font-extrabold text-[#2a1a24] shadow-[0_14px_30px_-12px_rgba(217,181,111,.8)] hover:brightness-105", className)}>{children}<ArrowLeft size={17} /></Link>;
}

function SectionHead({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-[12.5px] font-bold text-rose">{kicker}</p>
      <h2 className="mt-2 text-[24px] font-extrabold leading-[1.6] text-ink sm:text-[30px]">{title}</h2>
      {sub && <p className="mt-3 text-[14.5px] leading-8 text-ink2">{sub}</p>}
    </div>
  );
}

const Mark = ({ v }: { v: 0 | 1 | 2 }) => v === 2
  ? <span className="mx-auto grid size-7 place-items-center rounded-full bg-sagesoft text-sage" aria-label="کامل"><Check size={16} strokeWidth={3} /></span>
  : v === 1 ? <span className="mx-auto grid size-7 place-items-center rounded-full bg-ambersoft text-amber" aria-label="محدود"><Minus size={16} strokeWidth={3} /></span>
  : <span className="mx-auto grid size-7 place-items-center rounded-full bg-surface2 text-ink3" aria-label="ندارد"><X size={15} strokeWidth={3} /></span>;

export default async function Landing() {
  const { plans, names } = await catalog();
  // Signed-in visitors can still read the landing; the header offers their panel instead of sign-up.
  const role = await roleFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  const panel = role ? panelFor(role) : null;
  const firstPlanWith = (moduleId: string) => plans.find((p) => p.modules.includes(moduleId));

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* ── header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#24131e]/85 text-white backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold"><span className="grid size-10 place-items-center rounded-2xl bg-[image:var(--grad-rose)]"><Flower2 size={20} /></span><span className="text-[17px]">اکسیر بیوتی</span></Link>
          <nav className="mr-6 hidden items-center gap-1 md:flex" aria-label="بخش‌های صفحه">
            {nav.map(([h, l]) => <a key={h} href={h} className="rounded-full px-3 py-2 text-[13.5px] font-semibold text-white/75 hover:bg-white/10 hover:text-white">{l}</a>)}
            <Link href="/finder" className="rounded-full px-3 py-2 text-[13.5px] font-semibold text-white/75 hover:bg-white/10 hover:text-white">سالن‌یاب</Link>
            <Link href="/store" className="rounded-full px-3 py-2 text-[13.5px] font-semibold text-white/75 hover:bg-white/10 hover:text-white">فروشگاه</Link>
          </nav>
          <div className="mr-auto flex items-center gap-1.5">
            <span className="hidden sm:block"><ThemeToggle iconOnly /></span>
            {panel ? (
              <Link href={panel} className="press inline-flex rounded-xl bg-[image:var(--grad-gold)] px-4 py-2 text-[13.5px] font-extrabold text-[#2a1a24]">ورود به پنل</Link>
            ) : (
              <>
                <Link href="/login" className="rounded-xl px-3 py-2 text-[13.5px] font-bold text-white/90 hover:bg-white/10">ورود</Link>
                <Link href="/signup" className="press hidden rounded-xl bg-[image:var(--grad-gold)] px-4 py-2 text-[13.5px] font-extrabold text-[#2a1a24] min-[380px]:inline-flex">شروع رایگان</Link>
              </>
            )}
            <details className="group relative md:hidden">
              <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-xl hover:bg-white/10 [&::-webkit-details-marker]:hidden" aria-label="منو"><Menu size={20} /></summary>
              <div className="absolute left-0 top-12 w-56 rounded-2xl border border-line bg-surface p-2 text-ink shadow-[var(--shadow-pop)]">
                {nav.map(([h, l]) => <a key={h} href={h} className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface2">{l}</a>)}
                <Link href="/finder" className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface2">سالن‌یاب (برای مشتری‌ها)</Link>
                <Link href="/store" className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface2">فروشگاه</Link>
                <Link href="/signup" className="mt-1 block rounded-xl bg-[image:var(--grad-rose)] px-3 py-2.5 text-center text-sm font-bold text-white">شروع رایگان</Link>
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* ── hero */}
      <section className="relative overflow-hidden bg-[image:var(--grad-plum)] text-white">
        <span className="pointer-events-none absolute -left-24 -top-32 size-[28rem] rounded-full bg-[radial-gradient(circle,rgba(217,181,111,.28),transparent_65%)]" aria-hidden />
        <span className="pointer-events-none absolute -bottom-40 right-0 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(198,90,128,.42),transparent_65%)]" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 md:grid-cols-[1.1fr_1fr] md:pb-28 md:pt-20">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white/85"><Sparkles size={13} className="text-[#e6c88e]" />نرم‌افزار تخصصی سالن‌های زیبایی</p>
            <h1 className="mt-5 text-[32px] font-extrabold leading-[1.5] sm:text-[44px]">سالن زیبایی خود را<br /><span className="bg-[image:var(--grad-gold)] bg-clip-text text-transparent">هوشمند</span> مدیریت کنید</h1>
            <p className="mt-4 max-w-xl text-[15px] leading-8 text-white/75 sm:text-base">نوبت‌دهی آنلاین، پرونده‌ی زیبایی مشتری، یادآوری پیامکی، باشگاه مشتریان و صندوق؛ همه در یک پنل ساده روی گوشی.</p>
            <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row">
              <CTA>ساخت سالن رایگان</CTA>
              <Link href="/finder" className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-5 text-[14px] font-bold text-white hover:bg-white/10"><MapPin size={16} />دنبال سالن هستم</Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-white/70">
              {["بدون کارت بانکی", "رایگان برای همیشه", "راه‌اندازی در ۲ دقیقه"].map((t) => <li key={t} className="flex items-center gap-1.5"><Check size={14} className="text-[#e6c88e]" />{t}</li>)}
            </ul>
          </div>

          {/* product preview */}
          <div className="relative mx-auto w-full max-w-sm py-6 sm:py-0" aria-hidden>
            <div className="rounded-[28px] border border-white/15 bg-white/[.07] p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,.7)] backdrop-blur">
              <div className="rounded-[20px] bg-surface p-4 text-ink">
                <div className="flex items-center justify-between"><b className="text-sm">نوبت‌های امروز</b><span className="rounded-full bg-rosesoft px-2 py-0.5 text-[11px] font-bold text-rosedeep">۶ نوبت</span></div>
                <ul className="mt-3 space-y-2">
                  {[["۱۰:۰۰", "رنگ ریشه", "مریم ک.", "bg-rose"], ["۱۱:۳۰", "کاشت ناخن", "نگار س.", "bg-gold"], ["۱۳:۰۰", "فیشیال", "سحر م.", "bg-sage"], ["۱۵:۰۰", "براشینگ", "الهام ر.", "bg-sky"]].map(([t, s, c, dot]) => (
                    <li key={t} className="flex items-center gap-3 rounded-2xl bg-surface2 px-3 py-2.5">
                      <span className={clsx("h-8 w-1 rounded-full", dot)} />
                      <span className="min-w-0 flex-1"><b className="block text-[13px]">{s}</b><span className="text-[11px] text-ink3">{c}</span></span>
                      <span className="text-[12px] font-bold text-ink2">{t}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-sagesoft p-2.5"><p className="text-[10.5px] text-sage">درآمد امروز</p><b className="text-[15px] text-ink">۴٫۸ میلیون</b></div>
                  <div className="rounded-2xl bg-goldsoft p-2.5"><p className="text-[10.5px] text-gold">مشتری جدید</p><b className="text-[15px] text-ink">۳ نفر</b></div>
                </div>
              </div>
            </div>
            <div className="absolute -top-1 right-4 flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 text-ink shadow-[var(--shadow-pop)] sm:-right-10 sm:top-10"><span className="grid size-8 place-items-center rounded-xl bg-sagesoft text-sage"><CalendarCheck size={16} /></span><span className="text-[11.5px] leading-5"><b className="block">نوبت آنلاین جدید</b><span className="text-ink3">از لینک اینستاگرام</span></span></div>
            <div className="absolute -bottom-1 left-4 flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 text-ink shadow-[var(--shadow-pop)] sm:-left-8 sm:bottom-10"><span className="grid size-8 place-items-center rounded-xl bg-rosesoft text-rose"><BellRing size={16} /></span><span className="text-[11.5px] leading-5"><b className="block">یادآوری ارسال شد</b><span className="text-ink3">۲ ساعت قبل از نوبت</span></span></div>
          </div>
        </div>
      </section>

      {/* ── perks strip */}
      <section className="relative z-10 mx-auto -mt-10 max-w-6xl px-4">
        <ul className="grid grid-cols-2 gap-2 rounded-3xl border border-line bg-surface p-3 shadow-[var(--shadow-card)] md:grid-cols-4">
          {PERKS.map((p) => (
            <li key={p.title} className="flex flex-col items-start gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rosesoft text-rose"><p.icon size={19} /></span>
              <span className="min-w-0"><b className="block text-[13px]">{p.title}</b><span className="text-[11.5px] leading-5 text-ink3">{p.desc}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── funnel */}
      <section id="funnel" className="scroll-mt-20 px-4 py-20">
        <SectionHead kicker="از اولین بازدید تا مشتری وفادار" title="هر مرحله از مسیر مشتری، یک ابزار" sub="اکسیر بیوتی کنار شماست تا مشتری جدید پیدا کنید، نوبت بگیرید، نگهش دارید و از هر مراجعه درآمد بیشتری بسازید." />
        <ol className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-2" aria-label="مراحل">
          {FUNNEL.map((s) => <li key={s.key}><a href={`#${s.key}`} className="press inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-bold text-ink2 hover:border-rose/40 hover:text-rosedeep"><span className="grid size-6 place-items-center rounded-full bg-[image:var(--grad-rose)] text-[11px] text-white">{s.step}</span>{s.short}</a></li>)}
        </ol>
        <div className="mx-auto mt-12 max-w-6xl space-y-14">
          {FUNNEL.map((s) => (
            <div key={s.key} id={s.key} className="scroll-mt-24 grid gap-6 lg:grid-cols-[280px_1fr] lg:gap-10">
              <div className="lg:sticky lg:top-24 lg:self-start">
                <span className="grid size-11 place-items-center rounded-2xl bg-[image:var(--grad-rose)] text-lg font-extrabold text-white">{s.step}</span>
                <h3 className="mt-3 text-[20px] font-extrabold leading-9 sm:text-[22px]">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-7 text-ink2">{s.lead}</p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {s.features.map((f) => {
                  const plan = firstPlanWith(f.module);
                  return (
                    <li key={f.title}>
                      <Link href={f.href} className="press group flex h-full gap-3.5 rounded-3xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] transition-colors hover:border-rose/40 sm:p-5">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rosesoft text-rose transition-colors group-hover:bg-[image:var(--grad-rose)] group-hover:text-white"><f.icon size={20} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="text-[15px]">{f.title}</b>{plan && <span className={clsx("rounded-full px-2 py-0.5 text-[10.5px] font-bold", plan.price === 0 ? "bg-sagesoft text-sage" : "bg-goldsoft text-gold")}>{plan.price === 0 ? "رایگان" : `از پلن ${plan.title}`}</span>}{!plan && plans.length > 0 && <span className="rounded-full bg-surface2 px-2 py-0.5 text-[10.5px] font-bold text-ink3">افزودنی</span>}</span>
                          <span className="mt-1 block text-[13px] leading-6 text-ink2">{f.desc}</span>
                          <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-rose opacity-80 group-hover:opacity-100">ورود به بخش<ArrowLeft size={13} /></span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 text-center"><CTA>همین حالا رایگان شروع کنید</CTA></div>
      </section>

      {/* ── compare */}
      <section id="compare" className="scroll-mt-20 bg-surface2/60 px-4 py-20">
        <SectionHead kicker="مقایسه‌ی شفاف" title="چرا اکسیر بیوتی، نه دفتر و دایرکت؟" sub="نوبت در دفتر و دایرکت اینستاگرام گم می‌شود، مشتری فراموش می‌کند و حساب‌وکتاب آخر ماه سردرگمی است." />
        <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <table className="w-full text-right text-[13px]">
            <thead>
              <tr className="border-b border-line bg-surface2/60 text-[12px] text-ink2">
                <th className="p-3 font-bold sm:p-4">امکانات</th>
                <th className="w-[19%] p-2 text-center font-extrabold text-rosedeep sm:p-4">اکسیر بیوتی</th>
                <th className="w-[17%] p-2 text-center font-bold sm:p-4">دفتر کاغذی</th>
                <th className="w-[17%] p-2 text-center font-bold sm:p-4">دایرکت و اکسل</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((r) => (
                <tr key={r.title} className="border-b border-line last:border-0">
                  <td className="p-3 sm:p-4"><b className="block text-[13.5px]">{r.title}</b><span className="hidden text-[12px] text-ink3 sm:block">{r.sub}</span></td>
                  <td className="bg-rosesoft/40 p-2 sm:p-4"><Mark v={r.exir} /></td>
                  <td className="p-2 sm:p-4"><Mark v={r.paper} /></td>
                  <td className="p-2 sm:p-4"><Mark v={r.dm} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 flex flex-wrap justify-center gap-4 text-[12px] text-ink3"><span className="flex items-center gap-1.5"><Mark v={2} />کامل</span><span className="flex items-center gap-1.5"><Mark v={1} />محدود</span><span className="flex items-center gap-1.5"><Mark v={0} />ندارد</span></p>
      </section>

      {/* ── pricing */}
      <section id="pricing" className="scroll-mt-20 px-4 py-20">
        <SectionHead kicker="تعرفه‌ها" title="رایگان شروع کنید، با رشد سالن ارتقا دهید" sub="هسته‌ی نوبت‌دهی و مدیریت مشتری برای همیشه رایگان است؛ هر وقت ابزار بیشتری خواستید، پلن را ارتقا دهید." />
        <div className={clsx("mx-auto mt-10 grid max-w-5xl gap-4", plans.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
          {plans.map((p, i) => {
            const featured = i === plans.length - 1 && plans.length > 1;
            const prev = plans[i - 1];
            const extra = p.modules.filter((m) => !prev || !prev.modules.includes(m)).map((m) => names.get(m)).filter((n): n is string => !!n);
            return (
              <div key={p.code} className={clsx("relative flex flex-col rounded-3xl border p-6", featured ? "border-transparent bg-[image:var(--grad-plum)] text-white shadow-[var(--shadow-pop)]" : "border-line bg-surface shadow-[var(--shadow-card)]")}>
                {featured && <span className="absolute -top-3 right-6 rounded-full bg-[image:var(--grad-gold)] px-3 py-1 text-[11px] font-extrabold text-[#2a1a24]">پیشنهاد ما</span>}
                <b className="text-lg">پلن {p.title}</b>
                <p className={clsx("mt-1 min-h-12 text-[13px] leading-6", featured ? "text-white/70" : "text-ink2")}>{p.tagline}</p>
                <p className="mt-3 flex items-end gap-1.5"><span className="text-[32px] font-extrabold leading-none">{p.price === 0 ? "۰" : fa(p.price)}</span><span className={clsx("pb-1 text-[12px]", featured ? "text-white/70" : "text-ink3")}>{p.price === 0 ? "تومان · برای همیشه" : "تومان / ماه"}</span></p>
                <ul className="mt-5 flex-1 space-y-2.5 text-[13.5px]">
                  <li className="flex items-start gap-2"><Check size={16} className={clsx("mt-0.5 shrink-0", featured ? "text-[#e6c88e]" : "text-sage")} />{p.staff > 1 ? `تا ${fa(p.staff)} متخصص` : "۱ متخصص"}</li>
                  {prev && <li className="flex items-start gap-2 font-bold"><Check size={16} className={clsx("mt-0.5 shrink-0", featured ? "text-[#e6c88e]" : "text-sage")} />همه‌ی امکانات پلن {prev.title}</li>}
                  {extra.map((n) => <li key={n} className="flex items-start gap-2"><Check size={16} className={clsx("mt-0.5 shrink-0", featured ? "text-[#e6c88e]" : "text-sage")} />{n}</li>)}
                </ul>
                <Link href="/signup" className={clsx("press mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl text-[14px] font-extrabold", featured ? "bg-[image:var(--grad-gold)] text-[#2a1a24]" : p.price === 0 ? "bg-[image:var(--grad-rose)] text-white" : "border border-line text-ink hover:bg-surface2")}>{p.price === 0 ? "شروع رایگان" : "شروع رایگان و ارتقا"}</Link>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[12.5px] text-ink3">اعتبار پیامک جداگانه و به اندازه‌ی مصرف شارژ می‌شود · ماژول‌های افزودنی را جدا هم می‌توانید فعال کنید</p>
      </section>

      {/* ── steps */}
      <section className="bg-surface2/60 px-4 py-20">
        <SectionHead kicker="راه‌اندازی" title="سه قدم تا اولین نوبت آنلاین" />
        <ol className="mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-3">
          {[["ثبت‌نام با موبایل", "نام خود، نام سالن و شماره موبایل؛ کد پیامکی را وارد کنید و تمام."], ["منوی خدمات با قیمت خودتان", "خدماتی که ارائه می‌دهید را انتخاب کنید و قیمت و مدت هر کدام را بنویسید."], ["لینک رزرو را بفرستید", "لینک اختصاصی سالن را در بیو اینستاگرام بگذارید؛ مشتری‌ها خودشان نوبت می‌گیرند."]].map(([t, d], i) => (
            <li key={t} className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
              <span className="grid size-10 place-items-center rounded-2xl bg-rosesoft text-[15px] font-extrabold text-rose">{fa(i + 1)}</span>
              <b className="mt-4 block text-[16px]">{t}</b>
              <p className="mt-2 text-[13.5px] leading-7 text-ink2">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── faq */}
      <section id="faq" className="scroll-mt-20 px-4 py-20">
        <SectionHead kicker="سؤالات پرتکرار" title="پیش از شروع بدانید" />
        <div className="mx-auto mt-10 max-w-3xl space-y-2.5">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-line bg-surface px-5 shadow-[var(--shadow-card)] open:pb-4">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-bold [&::-webkit-details-marker]:hidden">{f.q}<ChevronDown size={18} className="shrink-0 text-ink3 transition-transform group-open:rotate-180" /></summary>
              <p className="text-[13.5px] leading-7 text-ink2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── final cta */}
      <section className="px-4 pb-20">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[32px] bg-[image:var(--grad-plum)] px-6 py-14 text-center text-white">
          <span className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-[radial-gradient(circle,rgba(198,90,128,.5),transparent_65%)]" aria-hidden />
          <div className="relative">
            <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#e6c88e]"><Star size={14} />رایگان شروع کنید، بدون کارت بانکی</p>
            <h2 className="mx-auto mt-3 max-w-xl text-[24px] font-extrabold leading-[1.7] sm:text-[30px]">همین امروز اولین نوبت آنلاین سالن‌تان را بگیرید</h2>
            <CTA className="mt-7">ساخت سالن رایگان</CTA>
          </div>
        </div>
      </section>

      {/* ── footer */}
      <footer className="border-t border-line px-4 py-10 text-[13px] text-ink2">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <p className="flex items-center gap-2 font-extrabold text-ink"><span className="grid size-8 place-items-center rounded-xl bg-[image:var(--grad-rose)] text-white"><Flower2 size={16} /></span>اکسیر بیوتی</p>
            <p className="mt-2 leading-7 text-ink3">نرم‌افزار مدیریت و نوبت‌دهی آنلاین سالن‌های زیبایی؛ از خانواده‌ی محصولات اکسیر.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
            <Link href="/signup" className="hover:text-ink">ثبت‌نام رایگان</Link>
            <Link href="/login" className="hover:text-ink">ورود مدیر و پرسنل</Link>
            <Link href="/finder" className="hover:text-ink">سالن‌یاب</Link>
            <Link href="/store" className="hover:text-ink">فروشگاه</Link>
            <Link href="/store/track" className="hover:text-ink">پیگیری سفارش</Link>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-[12px] text-ink3">© {new Date().toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric" })} اکسیر بیوتی</p>
      </footer>
    </div>
  );
}
