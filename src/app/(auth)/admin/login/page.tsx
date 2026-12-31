"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Field, fieldCls } from "@/components/ui";
import { actions } from "@/lib/db";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { digits, isEmail } from "@/lib/validate";

const rtlLtr = { textAlign: "right" } as const;

/** Platform admin sign-in: email + password, then a code on the admin's phone. Deliberately not linked from the salon-facing pages. */
export default function AdminLogin() {
  const router = useRouter();
  const [setup, setSetup] = useState(false);
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = (toSetup: boolean) => { setSetup(toSetup); setSent(false); setPass(""); setCode(""); setErr(""); setMsg(""); };

  async function submit() {
    if (!isEmail(email)) return setErr("ایمیل معتبر وارد کنید.");
    if (!setup && !pass) return setErr("رمز عبور را وارد کنید.");
    if (sent && setup && pass.length < 10) return setErr("رمز عبور باید حداقل ۱۰ کاراکتر باشد.");
    setBusy(true); setErr("");
    try {
      const mail = email.trim(), otp = sent ? digits(code).trim() : undefined;
      if (setup) {
        const r = await crm.adminSetup(mail, otp, sent ? pass : undefined);
        if (r.step === "code") { setSent(true); setMsg("اگر این حساب هنوز رمز نداشته باشد، کد به موبایل آن پیامک شد."); }
        else { reset(false); setMsg("رمز ثبت شد. حالا وارد شوید."); }
        return;
      }
      const u = await crm.login(mail, pass, otp);
      if (u.step === "code") { setSent(true); setMsg(`کد به موبایل منتهی به ${u.phoneHint} پیامک شد.`); return; }
      actions.login("admin", u.name ?? "");
      router.push("/admin");
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <h1 className="mb-5 text-center text-xl font-extrabold text-ink">{setup ? "تعیین رمز مدیر (بار اول)" : "ورود مدیر سامانه"}</h1>
      <Card className="mx-auto max-w-md p-5 sm:p-6">
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-4">
          <Field label="ایمیل"><input value={email} onChange={(e) => setEmail(e.target.value)} disabled={sent} type="email" dir="ltr" style={rtlLtr} className={fieldCls} autoComplete="username" /></Field>
          {!setup && <Field label="رمز عبور"><input value={pass} onChange={(e) => setPass(e.target.value)} disabled={sent} type="password" dir="ltr" style={rtlLtr} className={fieldCls} autoComplete="current-password" /></Field>}
          {sent && <Field label="کد پیامک‌شده"><input autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} dir="ltr" style={rtlLtr} className={fieldCls} autoComplete="one-time-code" /></Field>}
          {setup && sent && <Field label="رمز عبور تازه (حداقل ۱۰ کاراکتر)"><input value={pass} onChange={(e) => setPass(e.target.value)} type="password" dir="ltr" style={rtlLtr} className={fieldCls} autoComplete="new-password" /></Field>}
          {msg && <p role="status" className="rounded-xl bg-surface2 p-2.5 text-xs text-ink2">{msg}</p>}
          {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
          <Button type="submit" disabled={busy} className="w-full !min-h-11">{busy ? "لطفاً صبر کنید…" : !sent ? "دریافت کد تأیید" : setup ? "ثبت رمز" : "ورود"}</Button>
        </form>
        <button type="button" onClick={() => reset(!setup)} className="mt-4 w-full cursor-pointer text-center text-xs font-bold text-ink3">{setup ? "بازگشت به ورود" : "بار اول است؟ تعیین رمز"}</button>
      </Card>
    </>
  );
}
