"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button, Card, Field, fieldCls } from "@/components/ui";
import { actions } from "@/lib/db";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { digits, isPhone } from "@/lib/validate";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const dest = (fallback: string) => (next && next.startsWith("/") && !next.startsWith("//") ? next : fallback);

  useEffect(() => { if (next?.startsWith("/admin")) router.replace("/admin/login"); }, [next, router]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  const sendCode = () => {
    if (!isPhone(phone)) return setErr("شماره موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).");
    return run(async () => { await crm.otpRequest(digits(phone).replace(/\s/g, "")); setSent(true); });
  };
  const ownerLogin = () => {
    if (!/^\d{6}$/.test(digits(code))) return setErr("کد تأیید ۶ رقمی است.");
    return run(async () => {
      const u = await crm.otpVerify(digits(phone).replace(/\s/g, ""), digits(code));
      actions.login("owner", u.name); // keeps the not-yet-migrated screens (still on the prototype data) signed in
      router.push(dest("/dashboard"));
    });
  };
  return (
    <>
    <h1 className="mb-5 text-center text-xl font-extrabold text-ink sm:text-2xl">ورود به اکسیر بیوتی</h1>
    <Card className="mx-auto max-w-md p-5 sm:p-6">
        <form onSubmit={(e) => { e.preventDefault(); if (sent) ownerLogin(); else sendCode(); }} className="space-y-4">
          <Field label="شماره موبایل (مدیر یا پرسنل سالن)"><input value={phone} onChange={(e) => setPhone(e.target.value)} disabled={sent} inputMode="tel" dir="ltr" placeholder="09123456789" style={{ textAlign: "right" }} className={fieldCls} autoComplete="tel" /></Field>
          {sent && (
            <>
              <Field label="کد تأیید ۶ رقمی"><input autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" dir="ltr" maxLength={6} style={{ textAlign: "center", letterSpacing: "0.4em" }} className={fieldCls} autoComplete="one-time-code" /></Field>
              <p className="text-xs text-ink3">کد از طریق پیامک برای {phone} ارسال شد؛ تا ۲ دقیقه معتبر است. <button type="button" onClick={() => { setSent(false); setCode(""); }} className="cursor-pointer font-semibold text-rose">ویرایش شماره</button></p>
            </>
          )}
          {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
          <Button type="submit" disabled={busy} className="w-full !min-h-11">{busy ? "لطفاً صبر کنید…" : sent ? "ورود" : "دریافت کد تأیید"}</Button>
          <p className="text-center text-sm text-ink2">سالن جدید هستید؟ <Link href="/signup" className="font-bold text-rose">ثبت‌نام رایگان</Link></p>
        </form>
    </Card>
    </>
  );
}

export default function Login() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
