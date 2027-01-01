"use client";
import { Suspense, useState } from "react";
import clsx from "clsx";
import { Badge, Button, Card, CardHead, Field, FormActions, FormGrid, PageTitle, TextButton, fieldCls } from "@/components/ui";
import { Loaded, Notice, day, useAction } from "@/components/live/admin";
import { LiveGate, useMe } from "@/components/live/LiveGate";
import { TICKET_STATUS, TicketChat } from "@/components/live/TicketChat";
import { supportApi } from "@/lib/adminApi";
import { useDeepLink } from "@/lib/useDeepLink";
import { useQuery } from "@/lib/useQuery";

function Board() {
  const q = useQuery(supportApi.list, []);
  const act = useAction(q.reload);
  const [sel, setSel] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [urgent, setUrgent] = useState(false);
  useDeepLink((p) => { const t = p.get("t"); if (t) setSel(t); });
  return (
    <Loaded q={q}>{(list) => (
      <>
        <PageTitle title="پشتیبانی" sub="سؤال یا مشکل خود را بنویسید؛ پاسخ همین‌جا و در زنگوله می‌آید" actions={list.length > 0 && !writing ? <TextButton onClick={() => setWriting(true)}>+ پیام تازه</TextButton> : undefined} />
        <Notice note={act.note} />
        {(writing || !list.length) && (
          <Card className="mb-4 max-w-2xl p-5">
            <CardHead title="پیام تازه" />
            <FormGrid>
              <Field label="موضوع" wide><input className={fieldCls} maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
              <Field label="توضیح" wide><textarea rows={4} className={fieldCls} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#b4536f]" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> فوری است (کارم متوقف شده)</label>
              <FormActions>
                {list.length > 0 && <TextButton tone="muted" onClick={() => setWriting(false)}>انصراف</TextButton>}
                <Button disabled={act.busy || subject.trim().length < 2 || body.trim().length < 2} onClick={() => void act.run(async () => { const t = await supportApi.open({ subject, body, urgent }); setSel(t.id); }, "پیام شما ثبت شد").then((ok) => { if (ok) { setSubject(""); setBody(""); setUrgent(false); setWriting(false); } })}>فرستادن</Button>
              </FormActions>
            </FormGrid>
          </Card>
        )}
        <div className="max-w-2xl space-y-3">
          {list.map((t) => (
            <Card key={t.id} className="overflow-hidden">
              <button type="button" aria-expanded={sel === t.id} onClick={() => setSel(sel === t.id ? null : t.id)} className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-right">
                <span className="min-w-0"><b className="block truncate text-sm">{t.subject}</b><span className="text-xs text-ink3">{day(t.updatedAt)}</span></span>
                <Badge tone={t.status === "ANSWERED" ? "sage" : t.status === "OPEN" ? "amber" : "neutral"}>{TICKET_STATUS[t.status]}</Badge>
              </button>
              <div className={clsx("border-t border-line p-4", sel !== t.id && "hidden")}>
                <TicketChat ticket={t} side="salon" busy={act.busy} onSend={(b) => act.run(() => supportApi.reply(t.id, b), "فرستاده شد")} />
              </div>
            </Card>
          ))}
        </div>
      </>
    )}</Loaded>
  );
}

function OwnerOnly() {
  return useMe().role === "OWNER" ? <Board /> : <Card className="mx-auto max-w-md p-6 text-center text-sm leading-7 text-ink2">گفتگو با پشتیبانی با حساب مالک سالن انجام می‌شود.</Card>;
}

export default function Support() { return <Suspense><LiveGate><OwnerOnly /></LiveGate></Suspense>; }
