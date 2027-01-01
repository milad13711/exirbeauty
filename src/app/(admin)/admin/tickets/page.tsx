"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import clsx from "clsx";
import { Badge, Card, PageTitle, TextButton } from "@/components/ui";
import { Chip } from "@/components/live/ui";
import { Loaded, Notice, day, useAction } from "@/components/live/admin";
import { TICKET_STATUS, TicketChat } from "@/components/live/TicketChat";
import { RemindButton } from "@/components/live/ReminderForm";
import { adminApi } from "@/lib/adminApi";
import { crm } from "@/lib/crmApi";
import { useDeepLink } from "@/lib/useDeepLink";
import { faNum } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const filters = [["OPEN", TICKET_STATUS.OPEN], ["ANSWERED", TICKET_STATUS.ANSWERED], ["CLOSED", TICKET_STATUS.CLOSED], ["ALL", "همه"]] as const;

function Board() {
  const q = useQuery(adminApi.tickets, []);
  const act = useAction(q.reload);
  // A support person with assigned plans starts on those salons.
  const me = useQuery(() => Promise.all([crm.me(), adminApi.teamNames()]), []);
  const myPlans = me.data?.[1].find((t) => t.id === me.data?.[0].userId)?.supportPlans ?? [];
  const [everyone, setEveryone] = useState(false);
  const [f, setF] = useState<(typeof filters)[number][0]>("OPEN");
  const [sel, setSel] = useState<string | null>(null);
  useDeepLink((p) => { const t = p.get("t"); if (t) { setSel(t); setF("ALL"); } });
  return (
    <Loaded q={q}>{(every) => {
      const all = everyone || !myPlans.length ? every : every.filter((t) => t.id === sel || myPlans.includes(t.tenant?.subscription?.plan.code ?? ""));
      // Urgent ones first, then the longest waiting.
      const list = all.filter((t) => f === "ALL" || t.status === f).sort((a, b) => Number(b.urgent) - Number(a.urgent) || (f === "OPEN" ? a.updatedAt.localeCompare(b.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)));
      const cur = all.find((t) => t.id === sel) ?? list[0];
      return (
        <>
          <PageTitle title="پشتیبانی" sub="گفتگوهای سالن‌ها با تیم پلتفرم" />
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{filters.map(([k, l]) => <Chip key={k} active={f === k} onClick={() => { setF(k); setSel(null); }}>{l} ({faNum(all.filter((t) => k === "ALL" || t.status === k).length)})</Chip>)}</div>
          {!!myPlans.length && <div className="mb-2"><TextButton onClick={() => setEveryone((v) => !v)}>{everyone ? "فقط سالن‌های پلن‌های من" : "نمایش همه‌ی سالن‌ها"}</TextButton></div>}
          <Notice note={act.note} />
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <Card className="max-h-[70vh] overflow-y-auto">
              <ul className="divide-y divide-line">
                {list.map((t) => (
                  <li key={t.id}><button type="button" onClick={() => setSel(t.id)} className={clsx("w-full cursor-pointer px-4 py-3 text-right", cur?.id === t.id && "bg-surface2")}>
                    <span className="flex items-center justify-between gap-2"><b className="truncate text-sm">{t.subject}</b>{t.urgent && <Badge tone="danger">فوری</Badge>}</span>
                    <span className="text-xs text-ink3">{t.tenant?.name} · {day(t.updatedAt)}</span>
                  </button></li>
                ))}
                {!list.length && <li className="p-5 text-sm text-ink3">گفتگویی در این دسته نیست.</li>}
              </ul>
            </Card>
            {cur && (
              <Card className="p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div><b>{cur.subject}</b><p className="text-xs text-ink3"><Link href={`/admin/tenants/${cur.tenant?.id}`} className="font-bold">{cur.tenant?.name}</Link> · {TICKET_STATUS[cur.status]}</p></div>
                  <span className="flex gap-4"><RemindButton key={cur.id} about={{ type: "ticket", id: cur.id, label: cur.subject }} /><TextButton onClick={() => void act.run(() => adminApi.ticketStatus(cur.id, cur.status === "CLOSED" ? "OPEN" : "CLOSED"), cur.status === "CLOSED" ? "گفتگو باز شد" : "گفتگو بسته شد")}>{cur.status === "CLOSED" ? "باز کردن دوباره" : "بستن گفتگو"}</TextButton></span>
                </div>
                <TicketChat key={cur.id} ticket={cur} side="admin" busy={act.busy} onSend={(body) => act.run(() => adminApi.reply(cur.id, body), "پاسخ فرستاده شد")} />
              </Card>
            )}
          </div>
        </>
      );
    }}</Loaded>
  );
}

export default function AdminTickets() { return <Suspense><Board /></Suspense>; }
