"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { Badge, Card, PageTitle, TextButton } from "@/components/ui";
import { Chip } from "@/components/live/ui";
import { Loaded, Notice, dayTime, useAction } from "@/components/live/admin";
import { ReminderForm } from "@/components/live/ReminderForm";
import { adminApi, type Reminder } from "@/lib/adminApi";
import { crm } from "@/lib/crmApi";
import { faNum } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const FILTERS = [["open", "باز"], ["mine", "کارهای من"], ["done", "انجام‌شده"]] as const;

export default function AdminReminders() {
  const q = useQuery(adminApi.reminders, []);
  const me = useQuery(() => crm.me(), []);
  const act = useAction(q.reload);
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("open");
  const [form, setForm] = useState<{ edit?: Reminder } | null>(null);
  const mine = (r: Reminder) => (r.assigneeId ?? r.createdById) === me.data?.userId;
  return (
    <>
      <PageTitle title="یادآوری‌ها" sub="کارهایی که تیم باید سر موعد پیگیری کند" actions={<TextButton onClick={() => setForm({})}>+ یادآوری تازه</TextButton>} />
      <Notice note={act.note} />
      <Loaded q={q}>{(all) => {
        const show = all.filter((r) => (f === "done" ? r.doneAt : !r.doneAt) && (f !== "mine" || mine(r)));
        return (
          <>
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{FILTERS.map(([k, l]) => <Chip key={k} active={f === k} onClick={() => setF(k)}>{l} ({faNum(all.filter((r) => (k === "done" ? r.doneAt : !r.doneAt) && (k !== "mine" || mine(r))).length)})</Chip>)}</div>
            <Card>
              <ul className="divide-y divide-line">
                {show.map((r) => {
                  const late = !r.doneAt && Date.parse(r.dueAt) <= Date.now();
                  return (
                    <li key={r.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                      <input type="checkbox" className="mt-1.5 size-4 shrink-0 cursor-pointer" aria-label={`انجام شد: ${r.title}`} checked={!!r.doneAt} disabled={act.busy} onChange={(e) => void act.run(() => adminApi.editReminder(r.id, { done: e.target.checked }), e.target.checked ? "انجام شد" : "دوباره باز شد")} />
                      <div className="min-w-0 flex-1">
                        <p className={clsx("text-sm font-bold", r.doneAt && "text-ink3 line-through")}>{r.title} {late && <Badge tone="danger">سررسید شده</Badge>}</p>
                        {r.note && <p className="mt-0.5 whitespace-pre-line text-[13px] text-ink2">{r.note}</p>}
                        <p className="mt-1 text-xs text-ink3">{dayTime(r.dueAt)} · {r.assignee ?? r.createdByName}{r.sms ? " · با پیامک" : ""}
                          {r.aboutLabel && <> · {r.href ? <Link href={r.href} className="font-bold underline">{r.aboutLabel}</Link> : r.aboutLabel}</>}</p>
                      </div>
                      <div className="flex shrink-0 gap-3"><TextButton onClick={() => setForm({ edit: r })}>ویرایش</TextButton><TextButton onClick={() => { if (window.confirm("این یادآوری حذف شود؟")) void act.run(() => adminApi.deleteReminder(r.id), "حذف شد"); }}>حذف</TextButton></div>
                    </li>
                  );
                })}
                {!show.length && <li className="p-5 text-sm text-ink3">یادآوری‌ای در این دسته نیست.</li>}
              </ul>
            </Card>
          </>
        );
      }}</Loaded>
      {form && <ReminderForm edit={form.edit} onClose={() => setForm(null)} onSaved={q.reload} />}
    </>
  );
}
