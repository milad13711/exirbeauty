import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronDown, Flower2 } from "lucide-react";
import clsx from "clsx";
import { cookies } from "next/headers";
import { prisma } from "@/server/db";
import { SESSION_COOKIE, panelFor, roleFromToken } from "@/lib/sessionRole";
import { FAQ } from "@/components/landing/content";
import { vatPercent } from "@/server/platform/payments/vat";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "اکسیر بیوتی | نرم‌افزار نوبت‌دهی سالن زیبایی",
  description: "نوبت‌ها، خدمات و مشتریان سالن را ساده مدیریت کنید. رایگان شروع کنید؛ بدون کارت بانکی.",
};

// One page, one action. Finder, store and the platform admin are separate products and stay out of the way here.
const STEPS = [
  ["ثبت‌نام کنید", "با شماره موبایل و کد پیامکی."],
  ["خدمات را بنویسید", "نام، قیمت و مدت هر خدمت."],
  ["نوبت ثبت کنید", "روی تقویم، در چند ثانیه."],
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

const primary = "press inline-flex min-h-12 items-center justify-center rounded-xl bg-rose px-7 text-[15px] font-extrabold text-white hover:brightness-110";

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="text-center text-[22px] font-extrabold leading-10 sm:text-[26px]">{children}</h2>;
}

export default async function Landing() {
  const { plans, names } = await catalog();
  // Signed-in visitors can still read the landing; the header offers their panel instead of sign-up.
  const role = await roleFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  const panel = role ? panelFor(role) : null;
  const start = panel ?? "/signup";
  const startLabel = panel ? "ورود به پنل" : "شروع رایگان";

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4">
          <Link href="/" className="flex items-center gap-2 text-[16px] font-extrabold"><span className="grid size-9 place-items-center rounded-xl bg-rose text-white"><Flower2 size={18} /></span>اکسیر بیوتی</Link>
          <div className="mr-auto flex items-center gap-1 text-[13.5px] font-bold">
            <a href="#pricing" className="hidden rounded-xl px-3 py-2 text-ink2 hover:bg-surface2 sm:block">تعرفه‌ها</a>
            {!panel && <Link href="/login" className="rounded-xl px-3 py-2 text-ink2 hover:bg-surface2">ورود</Link>}
            <Link href={start} className="press rounded-xl bg-rose px-4 py-2 text-white">{startLabel}</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-20 text-center sm:py-28">
          <h1 className="text-[30px] font-extrabold leading-[1.7] sm:text-[42px]">نوبت‌های سالن، ساده و مرتب</h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-8 text-ink2">تقویم، خدمات و مشتریان شما در یک جا، روی گوشی.</p>
          <Link href={start} className={clsx(primary, "mt-8")}>{startLabel}</Link>
          <p className="mt-3 text-[12.5px] text-ink3">رایگان برای همیشه · بدون کارت بانکی</p>
        </section>

        <section className="border-t border-line py-16">
          <Title>در سه قدم شروع کنید</Title>
          <ol className="mt-10 grid gap-8 text-center sm:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span className="mx-auto grid size-11 place-items-center rounded-full bg-rosesoft text-[16px] font-extrabold text-rosedeep">{fa(i + 1)}</span>
                <b className="mt-4 block text-[16px]">{t}</b>
                <p className="mt-1 text-[13.5px] leading-7 text-ink2">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {plans.length > 0 && (
          <section id="pricing" className="scroll-mt-20 border-t border-line py-16">
            <Title>رایگان شروع کنید؛ هر وقت خواستید ارتقا دهید</Title>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((p, i) => {
                const prev = plans[i - 1];
                const extra = p.modules.filter((m) => !prev || !prev.modules.includes(m)).map((m) => names.get(m)).filter((n): n is string => !!n);
                return (
                  <div key={p.code} className={clsx("flex flex-col rounded-2xl border p-5", p.price === 0 ? "border-rose" : "border-line")}>
                    <b className="text-[17px]">{p.title}</b>
                    <p className="mt-2 text-[24px] font-extrabold">{p.price === 0 ? "رایگان" : fa(p.price)}</p>
                    <p className="text-[12px] text-ink3">{p.price === 0 ? "برای همیشه" : "تومان در ماه"} · {fa(p.staff)} کاربر</p>
                    <ul className="mt-4 flex-1 space-y-2 border-t border-line pt-4 text-[13px] text-ink2">
                      {prev && <li className="font-bold text-ink">همه‌ی امکانات {prev.title}، و:</li>}
                      {extra.map((n) => <li key={n} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-sage" />{n}</li>)}
                    </ul>
                    <Link href={start} className={clsx("press mt-5 inline-flex min-h-11 items-center justify-center rounded-xl text-[13.5px] font-extrabold", p.price === 0 ? "bg-rose text-white" : "border border-line hover:bg-surface2")}>{startLabel}</Link>
                  </div>
                );
              })}
            </div>
            <p className="mt-6 text-center text-[12.5px] leading-6 text-ink3">{fa(vatPercent())}٪ مالیات هنگام پرداخت اضافه می‌شود · پیامک جداگانه و به اندازه‌ی مصرف</p>
          </section>
        )}

        <section className="border-t border-line py-16">
          <Title>سؤال‌های پرتکرار</Title>
          <div className="mx-auto mt-8 max-w-2xl divide-y divide-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-bold [&::-webkit-details-marker]:hidden">{f.q}<ChevronDown size={18} className="shrink-0 text-ink3 transition-transform group-open:rotate-180" /></summary>
                <p className="pb-4 text-[13.5px] leading-7 text-ink2">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line px-4 py-8 text-center text-[12.5px] text-ink3">
        <p>دنبال سالن هستید؟ <Link href="/finder" className="font-bold text-ink2">سالن‌یاب</Link> · خرید محصول: <Link href="/store" className="font-bold text-ink2">فروشگاه</Link></p>
        <p className="mt-3">© {new Date().toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric" })} اکسیر بیوتی</p>
      </footer>
    </div>
  );
}
