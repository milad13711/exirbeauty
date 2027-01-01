"use client";
import { useState } from "react";
import { Button, Card, CardHead, Field, PageTitle, fieldCls } from "@/components/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { TeamCard } from "@/components/live/TeamCard";
import { useQuery } from "@/lib/useQuery";

export default function AdminAccountPage() {
  const [current, setCurrent] = useState(""); const [next, setNext] = useState("");
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  const me = useQuery(() => crm.me(), []);

  async function save() {
    setMsg(""); setErr("");
    if (next.length < 10) return setErr("رمز تازه باید حداقل ۱۰ کاراکتر باشد.");
    setBusy(true);
    try { await crm.changePassword(current, next); setCurrent(""); setNext(""); setMsg("رمز تغییر کرد."); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageTitle title="حساب و تیم" sub="رمز ورود خودتان و کاربران پشتیبانی" />
      <div className="grid items-start gap-4 lg:grid-cols-[24rem_1fr]">
      <Card>
        <CardHead title="تغییر رمز" />
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-4 p-5">
          <Field label="رمز فعلی"><input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} dir="ltr" className={fieldCls} autoComplete="current-password" /></Field>
          <Field label="رمز تازه (حداقل ۱۰ کاراکتر)"><input type="password" value={next} onChange={(e) => setNext(e.target.value)} dir="ltr" className={fieldCls} autoComplete="new-password" /></Field>
          {err && <p role="alert" className="text-xs text-danger">{err}</p>}
          {msg && <p role="status" className="text-xs text-ink2">{msg}</p>}
          <Button type="submit" disabled={busy || !current || !next}>ذخیره</Button>
        </form>
      </Card>
      {me.data?.role === "SUPER_ADMIN" && <TeamCard me={me.data.userId} />}
      </div>
    </>
  );
}
