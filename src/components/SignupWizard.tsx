"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import { Button, Card, Field, fieldCls } from "@/components/ui";
import { crm } from "@/lib/crmApi";
import { ApiError, errorText } from "@/lib/api";
import { digits, isPhone } from "@/lib/validate";
import { fa } from "@/lib/fa";

const CITIES = ["تهران", "مشهد", "اصفهان", "کرج", "شیراز", "تبریز", "قم", "اهواز", "کرمانشاه", "رشت", "ارومیه", "یزد", "همدان", "کرمان", "اراک", "ساری", "قزوین", "زنجان", "بندرعباس", "گرگان"];
const cleanPhone = (p: string) => digits(p).replace(/[\s-]/g, "");

/** One screen: details + mobile → 6-digit code (submits itself when complete) → the salon exists on the free plan. */
export function SignupWizard() {
  const router = useRouter();
  const [f, setF] = useState({ ownerName: "", salonName: "", city: "", phone: "" });
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [err, setErr] = useState("");
  const [taken, setTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = useRef("");

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode() {
    setErr(""); setTaken(false);
    if (f.ownerName.trim().length < 2) return setErr("نام و نام خانوادگی خود را بنویسید.");
    if (f.salonName.trim().length < 2) return setErr("نام سالن را بنویسید.");
    if (!isPhone(f.phone)) return setErr("شماره موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).");
    setBusy(true);
    try {
      await crm.signupRequest(cleanPhone(f.phone));
      setSent(true); setCode(""); setWait(60); submitted.current = "";
    } catch (e) {
      if (e instanceof ApiError && e.code === "PHONE_TAKEN") setTaken(true);
      setErr(errorText(e));
    } finally { setBusy(false); }
  }

  async function verify(c: string) {
    if (!/^\d{6}$/.test(c) || submitted.current === c) return;
    submitted.current = c;
    setErr(""); setBusy(true);
    try {
      await crm.signup({ phone: cleanPhone(f.phone), code: c, ownerName: f.ownerName.trim(), salonName: f.salonName.trim(), city: f.city.trim() });
      router.push("/onboarding");
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
    }
  }

  const onCode = (v: string) => {
    const c = digits(v).replace(/\D/g, "").slice(0, 6);
    setCode(c);
    if (c.length === 6) verify(c);
  };

  return (
    <Card className="mx-auto max-w-md p-5 shadow-[var(--shadow-pop)] sm:p-6">
      {!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); sendCode(); }} className="space-y-3.5" noValidate>
          <Field label="نام و نام خانوادگی"><input value={f.ownerName} onChange={(e) => setF({ ...f, ownerName: e.target.value })} className={fieldCls} autoComplete="name" placeholder="مثلاً سارا احمدی" /></Field>
          <Field label="نام سالن یا برند"><input value={f.salonName} onChange={(e) => setF({ ...f, salonName: e.target.value })} className={fieldCls} autoComplete="organization" placeholder="مثلاً سالن رز" /></Field>
          <div className="grid grid-cols-1 gap-3.5 min-[400px]:grid-cols-2">
            <Field label="شهر">
              <input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} list="signup-cities" className={fieldCls} autoComplete="address-level2" placeholder="تهران" />
              <datalist id="signup-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="شماره موبایل"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" dir="ltr" placeholder="09123456789" style={{ textAlign: "right" }} className={fieldCls} autoComplete="tel" /></Field>
          </div>
          {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-xs leading-6 text-danger">{err}{taken && <> <Link href="/login" className="font-bold underline">ورود</Link></>}</p>}
          <Button type="submit" disabled={busy} className="w-full !min-h-12 text-[15px]">{busy ? "در حال ارسال…" : <>ساخت حساب رایگان<ArrowLeft size={16} /></>}</Button>
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-ink3">
            {["بدون کارت بانکی", "بدون محدودیت زمانی", "ورود با کد پیامکی"].map((t) => <li key={t} className="flex items-center gap-1"><Check size={13} className="text-sage" />{t}</li>)}
          </ul>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify(code); }} className="space-y-4 text-center">
          <div>
            <h2 className="text-lg font-extrabold">کد تأیید را وارد کنید</h2>
            <p className="mt-1 text-sm text-ink2">کد ۶ رقمی به <bdi dir="ltr" className="font-bold">{cleanPhone(f.phone)}</bdi> پیامک شد.
              <button type="button" onClick={() => { setSent(false); setErr(""); }} className="mr-1 inline-flex cursor-pointer items-center gap-0.5 font-semibold text-rose"><Pencil size={12} />ویرایش</button>
            </p>
          </div>
          <input autoFocus value={code} onChange={(e) => onCode(e.target.value)} aria-label="کد تأیید ۶ رقمی" inputMode="numeric" dir="ltr" maxLength={6} style={{ textAlign: "center", letterSpacing: "0.5em" }} className={`${fieldCls} !min-h-14 text-xl font-bold`} autoComplete="one-time-code" placeholder="––––––" />
          {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
          <Button type="submit" disabled={busy || code.length !== 6} className="w-full !min-h-12 text-[15px]">{busy ? "در حال ساخت سالن…" : "تأیید و ورود"}</Button>
          <p className="text-xs text-ink3">{wait > 0 ? <>ارسال دوباره تا {fa(wait)} ثانیه‌ی دیگر</> : <button type="button" onClick={sendCode} disabled={busy} className="cursor-pointer font-semibold text-rose">ارسال دوباره‌ی کد</button>}</p>
        </form>
      )}
      <p className="mt-5 border-t border-line pt-4 text-center text-sm text-ink2">حساب دارید؟ <Link href="/login" className="font-bold text-rose">ورود</Link></p>
    </Card>
  );
}
