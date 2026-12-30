"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Field, fieldCls } from "@/components/ui";
import { actions } from "@/lib/db";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { isEmail } from "@/lib/validate";

/** Platform admin sign-in. Deliberately not linked from the salon-facing pages. */
export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function login() {
    if (!isEmail(email) || pass.length < 6) return setErr("ایمیل معتبر و رمز حداقل ۶ کاراکتری وارد کنید.");
    setBusy(true); setErr("");
    try {
      const u = await crm.login(email.trim(), pass);
      actions.login("admin", u.name);
      router.push("/admin");
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <h1 className="mb-5 text-center text-xl font-extrabold text-ink">ورود مدیر سامانه</h1>
      <Card className="mx-auto max-w-md p-5 sm:p-6">
        <form onSubmit={(e) => { e.preventDefault(); void login(); }} className="space-y-4">
          <Field label="ایمیل"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" dir="ltr" style={{ textAlign: "right" }} className={fieldCls} autoComplete="username" /></Field>
          <Field label="رمز عبور"><input value={pass} onChange={(e) => setPass(e.target.value)} type="password" dir="ltr" style={{ textAlign: "right" }} className={fieldCls} autoComplete="current-password" /></Field>
          {err && <p role="alert" className="rounded-xl bg-dangersoft p-2.5 text-xs text-danger">{err}</p>}
          <Button type="submit" disabled={busy} className="w-full !min-h-11">{busy ? "لطفاً صبر کنید…" : "ورود"}</Button>
        </form>
      </Card>
    </>
  );
}
