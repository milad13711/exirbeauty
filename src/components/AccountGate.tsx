"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarClock, Check, LifeBuoy, X } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { ErrorNote, Spinner } from "@/components/live/ui";
import { Chip } from "@/components/live/ui";
import { useEntitlements } from "@/lib/entitlements";
import { crm } from "@/lib/crmApi";
import { useQuery } from "@/lib/useQuery";
import { errorText } from "@/lib/api";
import { faNum, toman } from "@/lib/fmt";

/** A suspended salon sees why its screens are closed, and where to ask. */
export function SuspendedNotice({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const t = useEntitlements().tenant;
  if (!t?.suspended) return <>{children}</>;
  return (
    <>
      <p role="alert" className="mb-4 rounded-2xl bg-dangersoft p-3.5 text-sm leading-7 text-danger">حساب سالن شما موقتاً تعلیق شده است و اطلاعاتتان محفوظ است. برای پیگیری به <Link href="/support" className="font-bold underline">پشتیبانی</Link> پیام بدهید.</p>
      {path.startsWith("/support") && children}
    </>
  );
}

/** When the paid period is over, the panel gives way to one page: renew, or knowingly move to the free plan. */
export function ExpiryGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { tenant, me, loading } = useEntitlements();
  if (loading) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  if (!tenant || tenant.suspended || tenant.subscription?.status !== "EXPIRED" || path.startsWith("/support")) return <>{children}</>;
  const owner = me?.role === "OWNER" || me?.role === "ADMIN" || me?.role === "SUPER_ADMIN";
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl space-y-4 px-4 py-8">
      <header className="text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ambersoft text-amber"><CalendarClock size={30} /></span>
        <h1 className="mt-4 text-2xl font-extrabold">اشتراک پلن {tenant.subscription.planTitle} تمام شده است</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-ink2">اطلاعات {tenant.name} محفوظ است. با تمدید، همه‌چیز همان‌جا که بود برمی‌گردد.</p>
      </header>
      {owner ? <Renew /> : <Card className="p-6 text-center text-sm leading-7 text-ink2">برای ادامه‌ی کار، مدیر سالن باید اشتراک را تمدید کند.</Card>}
      <p className="text-center"><Link href="/support" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-ink2"><LifeBuoy size={15} />گفتگو با پشتیبانی</Link></p>
    </main>
  );
}

function Renew() {
  const { tenant } = useEntitlements();
  const plans = useQuery(crm.plans, []);
  const lapse = useQuery(crm.lapse, []);
  const [code, setCode] = useState(tenant?.subscription?.planCode ?? "");
  const [months, setMonths] = useState(1);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const paid = plans.data?.filter((p) => p.priceMonthly > 0) ?? [];
  const picked = paid.find((p) => p.code === code) ?? paid[0];
  const net = (picked?.priceMonthly ?? 0) * months;
  const vat = Math.round((net * (picked?.vatPercent ?? 0)) / 100);
  const run = async (fn: () => Promise<void>) => { setErr(""); setBusy(true); try { await fn(); } catch (e) { setErr(errorText(e)); setBusy(false); } };
  const l = lapse.data;
  if (plans.loading && !plans.data) return <Spinner />;
  return (
    <>
      <Card className="space-y-4 p-5">
        <h2 className="font-extrabold">تمدید اشتراک</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {paid.map((p) => (
            <button key={p.code} onClick={() => setCode(p.code)} aria-pressed={picked?.code === p.code} className={`cursor-pointer rounded-2xl border p-3 text-right ${picked?.code === p.code ? "border-rose bg-rosesoft ring-1 ring-rose" : "border-line"}`}>
              <b className="block text-sm">{p.title}</b><span className="text-xs text-ink2">{toman(p.priceMonthly)} / ماه</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">{[1, 3, 6, 12].map((m) => <Chip key={m} active={months === m} onClick={() => setMonths(m)}>{faNum(m)} ماه</Chip>)}</div>
        {picked && <p className="flex flex-wrap justify-between gap-2 rounded-2xl bg-surface2 p-3 text-sm"><span className="text-ink2">با {faNum(picked.vatPercent)}٪ مالیات</span><b>{toman(net + vat)}</b></p>}
        {err && <ErrorNote message={err} />}
        <Button className="w-full" disabled={busy || !picked} onClick={() => run(async () => { window.location.assign((await crm.payPlan(picked!.code, months)).paymentUrl); })}>تمدید و پرداخت</Button>
      </Card>

      {!leaving ? (
        <p className="text-center"><button onClick={() => setLeaving(true)} className="cursor-pointer text-[13px] font-bold text-ink3 underline">می‌خواهم با پلن رایگان ادامه بدهم</button></p>
      ) : !l ? (lapse.error ? <ErrorNote message={errorText(lapse.error)} onRetry={lapse.reload} /> : <Spinner />) : (
        <Card className="space-y-3 p-5">
          <h2 className="font-extrabold">با پلن رایگان چه چیزی را از دست می‌دهید؟</h2>
          <ul className="space-y-1.5 text-sm">
            {l.losesOnlineBooking && <Lost>نوبت‌گیری آنلاین مشتری از لینک سالن</Lost>}
            {l.staffLogins > 0 && <Lost>ورود {faNum(l.staffLogins)} همکار (حسابشان غیرفعال می‌شود)</Lost>}
            {l.losesModules.map((m) => <Lost key={m}>{m}</Lost>)}
          </ul>
          <p className="flex items-start gap-2 rounded-2xl bg-sagesoft p-3 text-sm leading-7 text-sage"><Check size={16} className="mt-1 shrink-0" />{faNum(l.customers)} مشتری و {faNum(l.appointments)} نوبت شما پاک نمی‌شود. تقویم، خدمات و دفتر مشتریان برای یک کاربر می‌ماند.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" disabled={busy} onClick={() => run(async () => { await crm.chooseFree(); window.location.assign(window.location.pathname); })}>متوجهم، رایگان کن</Button>
            <button onClick={() => setLeaving(false)} className="cursor-pointer text-[13px] font-bold text-ink2">انصراف</button>
          </div>
        </Card>
      )}
    </>
  );
}

const Lost = ({ children }: { children: React.ReactNode }) => <li className="flex items-center gap-2"><X size={15} className="shrink-0 text-danger" />{children}</li>;
