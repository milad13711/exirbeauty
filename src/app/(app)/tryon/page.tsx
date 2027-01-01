"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, CardHead, Field, FormGrid, PageTitle, TextButton, fieldCls } from "@/components/ui";
import { ErrorNote, Spinner } from "@/components/live/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { DEFAULT_SHADES, KIND_LABEL, TRYON_KINDS, type TryOnKind } from "@/lib/tryonShades";
import { useQuery } from "@/lib/useQuery";

export default function TryOnColours() {
  const q = useQuery(crm.shades, []);
  const salon = useQuery(() => crm.tenant().catch(() => null), []);
  const [kind, setKind] = useState<TryOnKind>("LIP");
  const [title, setTitle] = useState(""); const [color, setColor] = useState("#b3122e");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr("");
    try { await fn(); await q.reload(); return true; } catch (e) { setErr(errorText(e)); return false; } finally { setBusy(false); }
  };
  const slug = salon.data?.slug;
  return (
    <>
      <PageTitle title="پرو مجازی" sub="رنگ‌هایی که مشتری با دوربین روی خودش امتحان می‌کند" actions={slug ? <Link href={`/s/${slug}/try`} target="_blank" className="text-[13px] font-bold text-rose">دیدن صفحه‌ی مشتری</Link> : undefined} />
      {err && <div className="mb-3"><ErrorNote message={err} /></div>}
      <Card className="mb-4 p-5">
        <form onSubmit={(e) => { e.preventDefault(); void run(() => crm.addShade({ kind, title, color })).then((ok) => { if (ok) setTitle(""); }); }} className="space-y-3">
          <FormGrid>
            <Field label="بخش"><select className={fieldCls} value={kind} onChange={(e) => setKind(e.target.value as TryOnKind)}>{TRYON_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></Field>
            <Field label="نام رنگ"><input className={fieldCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً مسی پاییزی" maxLength={40} /></Field>
            <Field label="رنگ"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[var(--control-h)] w-full cursor-pointer rounded-control border border-line bg-surface p-1" /></Field>
          </FormGrid>
          <Button type="submit" disabled={busy || title.trim().length < 2}>افزودن رنگ</Button>
        </form>
      </Card>
      {!q.data ? (q.error ? <ErrorNote message={errorText(q.error)} onRetry={q.reload} /> : <Spinner />) : (
        <div className="grid gap-4 md:grid-cols-2">
          {TRYON_KINDS.map((k) => {
            const own = q.data!.filter((s) => s.kind === k);
            return (
              <Card key={k}>
                <CardHead title={KIND_LABEL[k]} hint={own.length ? undefined : "رنگ‌های آماده؛ با افزودن رنگ خودتان جایگزین می‌شوند"} />
                <ul className="flex flex-wrap gap-3 p-4">
                  {(own.length ? own : DEFAULT_SHADES[k]).map((s) => (
                    <li key={s.id} className="flex items-center gap-2 text-[13px]">
                      <span aria-hidden className="size-7 rounded-full border-2 border-white shadow-[var(--shadow-card)]" style={{ background: s.color }} />{s.title}
                      {!!own.length && <TextButton tone="muted" onClick={() => void run(() => crm.deleteShade(s.id))}>حذف</TextButton>}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
