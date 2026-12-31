import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, BellRing, Bolt, CalendarCheck, CalendarDays, Check, ChevronDown, ChevronLeft, Gift, Search, Smartphone, Star, TrendingUp, UserRound, UsersRound, Wallet, Zap, type LucideIcon } from "lucide-react";
import clsx from "clsx";
import { cookies } from "next/headers";
import { prisma } from "@/server/db";
import { SESSION_COOKIE, panelFor, roleFromToken } from "@/lib/sessionRole";
import { FAQ } from "@/components/landing/content";
import { vatPercent } from "@/server/platform/payments/vat";
import { Logo } from "@/design/Logo";
import { HomeIcon } from "@/design/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "اکس بیوتی | مشتری‌هایتان را برگردانید",
  description: "نوبت‌ها، خدمات و مشتریان سالن‌تان را مرتب و آرام مدیریت کنید. رایگان شروع کنید؛ بدون کارت بانکی.",
};

// One page, one action. Finder, store and the platform admin are separate products and stay out of the way here.
// Every claim here is a real module; the small label says which plan it starts in.
const FEATURES: [LucideIcon, string, string, string][] = [
  [CalendarCheck, "رزرو آنلاین", "و تقویم شمسی", "از پلن هنرمند"],
  [UsersRound, "پرونده‌ی مشتری", "و سابقه‌ی خدمات", "رایگان"],
  [BellRing, "یادآوری نوبت", "با پیامک خودکار", "از پلن هنرمند"],
  [BarChart3, "صندوق و گزارش", "درآمد و عملکرد", "از پلن هنرمند"],
  [Gift, "باشگاه مشتریان", "امتیاز و وفاداری", "از پلن تیم"],
  [UserRound, "تیم و پرسنل", "تا ۱۰ همکار", "تیم و سالن"],
];
const POINTS = ["تقویم شمسی و محیط کاملاً فارسی", "روی گوشی و کامپیوتر، بدون نیاز به نصب", "شروع رایگان، بدون کارت بانکی"];
const WHY: [LucideIcon, string, string][] = [
  [Zap, "راه‌اندازی سریع", "با شماره موبایل"],
  [Smartphone, "همیشه همراه", "گوشی و کامپیوتر"],
  [Wallet, "حساب روشن", "صندوق و پورسانت"],
  [Star, "مشتری راضی‌تر", "یادآوری و نظرسنجی"],
];
const STEPS = [
  ["ثبت‌نام کنید", "با شماره موبایل و کد پیامکی."],
  ["خدمات‌تان را بنویسید", "نام، قیمت و مدت هر خدمت."],
  ["نوبت بدهید", "روی تقویم، در چند ثانیه."],
] as const;

const fa = (n: number) => n.toLocaleString("fa-IR");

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

const cta = "press btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-7 text-[15px] font-bold";
const glassBtn = "press btn-glass inline-flex min-h-11 items-center justify-center rounded-full px-6 text-[14.5px] font-medium";
const CRAFTS = ["همه", "رنگ و مو", "ناخن", "پوست", "مژه و ابرو", "میکاپ"];
// Small drawings of the app's screens, filled with made-up data (see components/live/Home.tsx).
const TODAY = [["۱۰:۰۰", "خانم رضایی", "پاکسازی پوست"], ["۱۲:۳۰", "خانم محمدی", "رنگ مو"], ["۱۵:۰۰", "خانم کریمی", "کاشت ناخن"]];
const FREE_DAYS = [2, 3, 5, 9, 10, 15, 16, 17, 22, 23, 26];

function Rows({ rows }: { rows: string[][] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map(([t, n, sv]) => (
        <li key={t} className="flex items-center gap-2 py-1.5">
          <b className="w-10 border-l border-line pl-1.5 text-center text-[11px] font-bold">{t}</b>
          <span className="orb grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold">{n.split(" ")[1][0]}</span>
          <span className="min-w-0 flex-1 text-[10px] leading-4"><b className="block truncate">{n}</b><span className="block text-[9px] text-ink3">{sv}</span></span>
          <ChevronLeft size={11} className="text-ink3" />
        </li>
      ))}
    </ul>
  );
}

const phone = "overflow-hidden rounded-[36px] border-[5px] border-white bg-bg shadow-[0_40px_60px_-30px_rgba(30,20,50,.35)]";

function Hero() {
  return (
    <figure className="relative mx-auto h-[34rem] w-full max-w-[25rem]">
      <div aria-hidden className={clsx(phone, "holo absolute left-0 top-16 w-48 -rotate-6 !rounded-[36px] !border-[5px] !border-white px-3 pb-5 pt-5")}>
        <p className="text-[15px] leading-7"><b className="font-extrabold">تقویـــم</b> <span className="font-light">نوبت</span></p>
        <div className="glass-panel mt-2 grid grid-cols-7 gap-y-1 !rounded-2xl p-1.5 text-center text-[8px]">
          {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((d) => <span key={d} className="text-ink3">{d}</span>)}
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <span key={d} className={clsx("mx-auto grid size-5 place-items-center rounded-full", d === 9 ? "bg-btn text-surface" : d === 12 ? "orb" : FREE_DAYS.includes(d) && "bg-surface")}>{fa(d)}</span>)}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[10px]">
          <span className="rounded-full bg-btn py-2 text-surface">۱۰:۳۰</span><span className="glass-panel !rounded-full py-2">۱۲:۰۰</span>
        </div>
        <p className="mt-3 rounded-full bg-btn py-2.5 text-center text-[10.5px] font-bold text-surface">ثبت نوبـــت</p>
      </div>
      <div className={clsx(phone, "absolute right-1 top-0 w-60 px-3 pb-3 pt-4")}>
        <div className="flex items-center justify-between">
          <span className="orb grid size-9 place-items-center rounded-full text-[12px] font-bold">ا</span>
          <span className="glass-panel grid size-9 place-items-center !rounded-full"><Search size={15} /></span>
        </div>
        <p className="mt-2 text-[10px] text-ink2">سلام خانم احمدی 👋</p>
        <p className="text-[18px] leading-7"><span className="font-light">امروزِ سالن</span><br /><b className="font-extrabold">در یک نگـــاه</b></p>
        <div className="holo mt-2 !rounded-[22px] p-3">
          <span className="flex items-end gap-1.5"><b className="numeral text-[40px]">۳</b><span className="pb-1 text-[10px] text-ink2">نوبت امروز</span></span>
          <span className="mt-2 block rounded-full bg-btn py-2 text-center text-[10.5px] font-bold text-surface">+ نوبت جدید</span>
        </div>
        <div className="glass-panel mt-2 !rounded-[20px] px-2.5 py-1">
          <Rows rows={TODAY} />
        </div>
        <div className="glass-panel mt-2 grid grid-cols-4 !rounded-full py-1">
          {([[HomeIcon, "خانه"], [CalendarDays, "نوبت‌ها"], [UsersRound, "مشتریان"], [Bolt, "تنظیمات"]] as [LucideIcon, string][]).map(([Icon, l], i) => (
            <span key={l} className="flex flex-col items-center text-[8px]"><span className={clsx("grid size-6 place-items-center rounded-full", i === 0 && "orb")}><Icon size={13} /></span>{l}</span>
          ))}
        </div>
      </div>
      <figcaption className="absolute -bottom-2 inset-x-0 text-center text-[11px] text-ink3">نمای نمونه</figcaption>
    </figure>
  );
}

function Heading({ light, bold }: { light: string; bold: string }) {
  return <h2 className="text-center text-[26px] leading-[1.7] sm:text-[34px]"><span className="font-light">{light}</span> <b className="font-extrabold">{bold}</b></h2>;
}
const circle = "grid place-items-center rounded-full bg-surface shadow-[var(--shadow-card)]";

export default async function Landing() {
  const { plans, names } = await catalog();
  // Signed-in visitors can still read the landing; the header offers their panel instead of sign-up.
  const role = await roleFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  const panel = role ? panelFor(role) : null;
  const start = panel ?? "/signup";
  const startLabel = panel ? "ورود به پنل" : "شروع رایگان";

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex h-20 max-w-5xl items-center gap-2 px-4">
        <Link href="/" aria-label="اکس بیوتی" className="shrink-0"><span className="hidden sm:block"><Logo height={34} /></span><span className="block sm:hidden"><Logo variant="mark" height={40} /></span></Link>
        <nav className="glass-panel mx-auto hidden gap-1 !rounded-full p-1.5 text-[13.5px] md:flex">
          {[["#features", "امکانات"], ["#pricing", "تعرفه‌ها"], ["#faq", "پرسش‌ها"]].map(([h, l]) => <a key={h} href={h} className="rounded-full px-4 py-2 hover:bg-surface">{l}</a>)}
        </nav>
        <Link href={panel ?? "/login"} className="press btn-primary mr-auto inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[13px] font-bold md:mr-0"><UserRound size={16} />ورود به پنل</Link>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="grid items-center gap-12 pb-16 pt-6 lg:grid-cols-2 lg:pt-12">
          <div className="text-center lg:text-right">
            <p className="text-[14px] text-ink2">نرم‌افزار مدیریت سالن زیبایی 👋</p>
            <h1 className="mt-3 text-[40px] leading-[1.55] sm:text-[60px]">
              <span className="font-light">مشتری‌هایتان را</span><br />
              <b className="font-black">برگردانیـــد</b>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-8 text-ink2 lg:mx-0">سابقه‌ی هر مشتری، تولدش و خدمتی که گرفته یک‌جا؛ با پیامک به‌موقع دوباره دعوتش کنید.</p>
            <p className="mt-1 text-[12px] text-ink3">ارسال پیامک از پلن هنرمند فعال است.</p>
            <ul aria-label="مناسب برای" className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
              {CRAFTS.map((c, i) => <li key={c} className={clsx("rounded-full px-4 py-2 text-[12.5px]", i === 0 ? "bg-btn text-surface" : "btn-glass")}>{c}</li>)}
            </ul>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Link href={start} className={cta}>{startLabel}<ChevronLeft size={17} /></Link>
              <a href="#pricing" className={glassBtn}>دیدن تعرفه‌ها</a>
            </div>
          </div>
          <Hero />
        </section>

        <ul id="features" className="glass-panel grid scroll-mt-6 grid-cols-2 gap-y-8 !rounded-[32px] px-3 py-8 sm:grid-cols-3 lg:grid-cols-6">
          {FEATURES.map(([Icon, a, b, plan]) => (
            <li key={a} className="text-center">
              <span className={clsx(circle, "mx-auto size-16")}><Icon size={28} /></span>
              <b className="mt-3 block text-[13.5px] font-bold">{a}</b>
              <span className="block text-[12px] text-ink2">{b}</span>
              <span className="mt-1 block text-[11px] text-ink3">{plan}</span>
            </li>
          ))}
        </ul>

        <section className="grid items-center gap-10 py-20 lg:grid-cols-2">
          <div className="text-center lg:text-right">
            <h2 className="text-[28px] leading-[1.7] sm:text-[36px]"><span className="font-light">همه‌چیز</span><br /><b className="font-extrabold">در یک برنامه</b></h2>
            <p className="mx-auto max-w-sm text-[14.5px] leading-8 text-ink2 lg:mx-0">یک همراه آرام و دقیق برای مدیریت سالن، هر زمان و هر کجا که باشید.</p>
            <ul className="mx-auto mt-5 w-fit space-y-3 text-right text-[14px] lg:mx-0">
              {POINTS.map((t) => <li key={t} className="flex items-center gap-2.5"><span className="orb grid size-6 shrink-0 place-items-center rounded-full"><Check size={13} /></span>{t}</li>)}
            </ul>
            <Link href={start} className={clsx(cta, "mt-7")}>{startLabel}<ChevronLeft size={17} /></Link>
          </div>
          <figure className="holo mx-auto w-full max-w-sm px-4 py-7">
            <div className="glass-panel relative mr-2 w-[90%] !rounded-[24px] p-3">
              <p className="flex items-center gap-1.5 text-[12px] font-bold"><CalendarDays size={15} />نوبت‌های امروز</p>
              <Rows rows={TODAY.slice(0, 2)} />
            </div>
            <div className="relative -mt-1 mr-auto w-[90%] rounded-[24px] bg-surface p-3 shadow-[var(--shadow-pop)]">
              <p className="flex items-center gap-1.5 text-[11px] text-ink3"><TrendingUp size={14} />درآمد ۳۰ روز اخیر</p>
              <b className="block text-[19px]">{fa(48_500_000)} تومان</b>
              <svg aria-hidden viewBox="0 0 200 50" preserveAspectRatio="none" className="mt-1 h-12 w-full">
                <path d="M200 40C175 36 160 30 135 31S100 34 75 16 30 16 0 7V50H200Z" fill="var(--holo-a)" opacity=".35" />
                <path d="M200 40C175 36 160 30 135 31S100 34 75 16 30 16 0 7" fill="none" stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="relative -mt-1 mr-3 flex w-4/5 items-center gap-3 rounded-full bg-btn p-2.5 pr-5 text-surface shadow-[var(--shadow-pop)]">
              <span className="min-w-0 flex-1 text-[12.5px] font-bold">باشگاه مشتریان<small className="block text-[10px] font-light opacity-70">امتیاز و جایزه</small></span>
              <span className="orb grid size-11 place-items-center rounded-full"><Gift size={20} /></span>
            </div>
            <figcaption className="mt-3 text-center text-[11px] text-ink3">نمای نمونه</figcaption>
          </figure>
        </section>

        <section className="grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
          <div className="glass-panel !rounded-[32px] p-6">
            <h2 className="text-[20px] font-bold">سه قدم تا اولین نوبت</h2>
            <ol className="mt-5 space-y-4">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex items-center gap-3">
                  <b className={clsx(circle, "size-11 shrink-0 text-[16px] font-extrabold")}>{fa(i + 1)}</b>
                  <span><b className="block text-[14.5px]">{t}</b><span className="text-[13px] text-ink2">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div className="holo p-6 text-center">
            <h2 className="text-[22px]"><span className="font-light">چرا</span> <b className="font-extrabold">اکس بیوتی؟</b></h2>
            <p className="mt-1 text-[13px] text-ink2">ساده برای شما، دلنشین برای مشتری</p>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {WHY.map(([Icon, t, d]) => (
                <li key={t} className="glass-panel !rounded-[24px] px-2 py-4">
                  <Icon size={26} className="mx-auto" />
                  <b className="mt-2 block text-[12.5px]">{t}</b>
                  <span className="block text-[11.5px] text-ink2">{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {plans.length > 0 && (
          <section id="pricing" className="scroll-mt-6 py-20">
            <Heading light="رایگان شروع کنید،" bold="با رشد سالن ارتقا دهید" />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((p, i) => {
                const prev = plans[i - 1];
                const extra = p.modules.filter((m) => !prev || !prev.modules.includes(m)).filter((m) => m !== "finder" && m !== "shop").map((m) => names.get(m)).filter((n): n is string => !!n);
                const free = p.price === 0;
                return (
                  <div key={p.code} className={clsx("flex flex-col p-6", free ? "rounded-[28px] bg-btn text-surface shadow-[var(--shadow-pop)]" : "glass-panel")}>
                    <b className="text-[17px]">{p.title}</b>
                    <p className={clsx("numeral mt-4 text-[34px]", free && "!text-surface")}>{free ? "رایگان" : fa(p.price)}</p>
                    <p className="mt-2 text-[12px] opacity-65">{free ? "برای همیشه" : "تومان در ماه"} · {fa(p.staff)} کاربر</p>
                    <ul className="mt-4 flex-1 space-y-2 border-t border-current/10 pt-4 text-[13px]">
                      {prev && <li className="font-bold">همه‌ی امکانات {prev.title}، و:</li>}
                      {extra.map((n) => <li key={n} className="flex items-start gap-2 opacity-80"><Check size={15} className="mt-0.5 shrink-0" />{n}</li>)}
                    </ul>
                    <Link href={start} className={clsx("press mt-5 inline-flex min-h-11 items-center justify-center rounded-full text-[13.5px] font-bold", free ? "bg-surface text-ink" : "btn-primary")}>{startLabel}</Link>
                  </div>
                );
              })}
            </div>
            <p className="mt-6 text-center text-[12.5px] leading-6 text-ink3">{fa(vatPercent())}٪ مالیات هنگام پرداخت اضافه می‌شود · پیامک جداگانه و به اندازه‌ی مصرف</p>
          </section>
        )}

        <section id="faq" className="scroll-mt-6 pb-20">
          <Heading light="سؤال‌های" bold="پرتکرار" />
          <div className="mx-auto mt-8 max-w-2xl space-y-2.5">
            {FAQ.map((f) => (
              <details key={f.q} className="glass-panel group !rounded-[24px] px-5">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-medium [&::-webkit-details-marker]:hidden">{f.q}<span className={clsx(circle, "size-9 shrink-0")}><ChevronDown size={18} className="transition-transform group-open:rotate-180" /></span></summary>
                <p className="pb-4 text-[13.5px] leading-7 text-ink2">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="holo flex flex-col items-center gap-5 px-6 py-10 text-center md:flex-row md:justify-between md:text-right">
          <div>
            <h2 className="text-[22px] leading-10"><span className="font-light">همین امروز</span> <b className="font-extrabold">سالن‌تان را مرتب کنید</b></h2>
            <p className="text-[13.5px] text-ink2">ثبت‌نام با شماره موبایل؛ رایگان و بدون کارت بانکی.</p>
          </div>
          <Link href={start} className={cta}>{startLabel}<ChevronLeft size={17} /></Link>
        </section>
      </main>

      <footer className="px-4 py-8 text-center text-[12.5px] text-ink3">
        <Logo height={40} className="mx-auto mb-4" />
        <p>© {new Date().toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric" })} اکس بیوتی</p>
        <p className="mt-1">محصولی از <a href="https://eta.co.ir" target="_blank" rel="noopener" className="font-bold text-ink">شرکت اکسیرتجارت امین</a></p>
      </footer>
    </div>
  );
}
