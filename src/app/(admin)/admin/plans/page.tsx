"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Field, PageTitle, Toggle, fieldCls } from "@/components/ui";
import { Loaded, Notice, useAction } from "@/components/live/admin";
import { adminApi, type PlanAdmin } from "@/lib/adminApi";
import { faNum, toman } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";
import { digits } from "@/lib/validate";

const num = (s: string) => Math.max(0, Math.round(Number(digits(s).replace(/[,٬]/g, "")) || 0));

function PlanCard({ p, reload }: { p: PlanAdmin; reload: () => unknown }) {
  const act = useAction(reload);
  const [v, setV] = useState({ title: p.title, tagline: p.tagline, price: String(p.priceMonthly), staff: String(p.staff), active: p.active });
  const free = p.code === "free";
  const changed = v.title !== p.title || v.tagline !== p.tagline || num(v.price) !== p.priceMonthly || num(v.staff) !== p.staff || v.active !== p.active;
  const save = () => {
    if (num(v.price) !== p.priceMonthly && !window.confirm(`قیمت «${p.title}» از ${toman(p.priceMonthly)} به ${toman(num(v.price))} تغییر کند؟ سایت و صفحه‌ی خرید همین عدد را نشان می‌دهند.`)) return;
    void act.run(() => adminApi.editPlan(p.code, { title: v.title, tagline: v.tagline, priceMonthly: num(v.price), staff: num(v.staff), active: v.active }), "ذخیره شد و روی سایت اعمال شد");
  };
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-extrabold">{p.title}</h2>{!p.active && <Badge tone="amber">پنهان</Badge>}</div>
      <p className="text-xs text-ink3">{faNum(p.salons)} سالن{p.priceMonthly ? ` · ارزش ماهانه ${toman(p.monthlyValue)}` : ""}</p>
      <Field label="نام پلن"><input className={fieldCls} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
      <Field label="توضیح کوتاه"><input className={fieldCls} value={v.tagline} onChange={(e) => setV({ ...v, tagline: e.target.value })} /></Field>
      <Field label="قیمت ماهانه (تومان، بدون مالیات)" hint={free ? "پلن رایگان همیشه رایگان است" : toman(num(v.price))}><input dir="ltr" inputMode="numeric" disabled={free} className={`${fieldCls} disabled:opacity-60`} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} /></Field>
      <Field label="تعداد کاربر"><input dir="ltr" inputMode="numeric" className={fieldCls} value={v.staff} onChange={(e) => setV({ ...v, staff: e.target.value })} /></Field>
      {!free && <div className="flex items-center justify-between text-sm"><span>نمایش برای خرید</span><Toggle on={v.active} label={`نمایش ${p.title}`} onChange={(active) => setV({ ...v, active })} /></div>}
      <Notice note={act.note} />
      <Button disabled={!changed || act.busy || v.title.trim().length < 2 || num(v.staff) < 1} onClick={save}>ذخیره</Button>
    </Card>
  );
}

export default function AdminPlans() {
  const q = useQuery(adminApi.plans, []);
  return (
    <>
      <PageTitle title="تعرفه پلن‌ها" sub="همین قیمت‌ها در سایت و صفحه‌ی خرید دیده می‌شوند" />
      <Loaded q={q}>{(plans) => <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{plans.map((p) => <PlanCard key={`${p.code}-${p.priceMonthly}-${p.staff}-${p.title}-${p.active}`} p={p} reload={q.reload} />)}</div>}</Loaded>
      <p className="mt-4 text-xs text-ink3">تغییر قیمت روی خریدها و تمدیدهای بعدی اثر دارد. امکانات هر پلن را در <Link href="/admin/modules" className="font-bold underline">ماژول‌ها و دسترسی پلن‌ها</Link> تعیین کنید.</p>
    </>
  );
}
