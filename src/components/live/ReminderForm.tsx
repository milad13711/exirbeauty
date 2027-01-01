"use client";
// Adding a reminder, from its own page or from the salon, ticket or payment it is about.
import { useState } from "react";
import { Button, Field, FormGrid, TextButton, fieldCls } from "@/components/ui";
import { DateField } from "@/components/JalaliCalendar";
import { Modal } from "@/components/live/ui";
import { Notice, useAction } from "@/components/live/admin";
import { adminApi, type Reminder, type ReminderAbout } from "@/lib/adminApi";
import { todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
/** The salon team works on Iran time, whatever the browser says. */
const toIso = (ymd: string, hm: string) => new Date(`${ymd}T${hm}:00+03:30`).toISOString();
const parts = (iso: string) => {
  const s = new Date(Date.parse(iso) + 3.5 * 3600_000).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
};

export function ReminderForm({ about, edit, onClose, onSaved }: { about?: ReminderAbout & { label?: string }; edit?: Reminder; onClose: () => void; onSaved?: () => unknown }) {
  const team = useQuery(adminApi.teamNames, []);
  const salons = useQuery(() => (about || edit ? Promise.resolve([]) : adminApi.salons()), []);
  const start = edit ? parts(edit.dueAt) : { date: todayLocal(), time: "10:00" };
  const [title, setTitle] = useState(edit?.title ?? "");
  const [note, setNote] = useState(edit?.note ?? "");
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [assignee, setAssignee] = useState(edit?.assigneeId ?? "");
  const [sms, setSms] = useState(edit?.sms ?? false);
  const [kind, setKind] = useState<"other" | "tenant">("other");
  const [salonId, setSalonId] = useState("");
  const [label, setLabel] = useState("");
  const act = useAction();
  const save = async () => {
    const b = { title, note, dueAt: toIso(date, time), sms, assigneeId: assignee || null };
    const subject: ReminderAbout = about ?? (kind === "tenant" ? { type: "tenant", id: salonId } : { type: "other", label });
    if (await act.run(() => (edit ? adminApi.editReminder(edit.id, b) : adminApi.addReminder({ ...b, about: subject })))) { await onSaved?.(); onClose(); }
  };
  const times = HOURS.includes(time) ? HOURS : [...HOURS, time].sort();
  return (
    <Modal title={edit ? "ویرایش یادآوری" : "یادآوری تازه"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Notice note={act.note?.ok ? null : act.note} />
        {(about?.label || edit?.aboutLabel) && <p className="text-xs text-ink3">درباره‌ی: <b className="text-ink2">{about?.label ?? edit?.aboutLabel}</b></p>}
        <Field label="چه چیزی یادتان بماند؟"><input className={fieldCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus /></Field>
        <FormGrid>
          <Field label="تاریخ"><DateField value={date} onChange={setDate} /></Field>
          <Field label="ساعت"><select className={fieldCls} value={time} onChange={(e) => setTime(e.target.value)}>{times.map((h) => <option key={h} value={h}>{h.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])}</option>)}</select></Field>
          {!about && !edit && <Field label="مرتبط با"><select className={fieldCls} value={kind} onChange={(e) => setKind(e.target.value as "other" | "tenant")}><option value="other">سند یا موضوع دیگر</option><option value="tenant">یک سالن (مشتری)</option></select></Field>}
          {!about && !edit && (kind === "tenant"
            ? <Field label="سالن"><select className={fieldCls} value={salonId} onChange={(e) => setSalonId(e.target.value)}><option value="">انتخاب کنید…</option>{(salons.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            : <Field label="نام سند یا موضوع (اختیاری)"><input className={fieldCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="مثلاً قرارداد، فاکتور ۱۲۰" maxLength={120} /></Field>)}
          <Field label="مسئول"><select className={fieldCls} value={assignee} onChange={(e) => setAssignee(e.target.value)}><option value="">خودم</option>{(team.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        </FormGrid>
        <Field label="توضیح (اختیاری)"><textarea className={fieldCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></Field>
        <label className="flex min-h-control-sm items-center gap-2 text-sm"><input type="checkbox" checked={sms} onChange={(e) => setSms(e.target.checked)} />سر موعد به مسئول پیامک هم برود</label>
        <div className="flex items-center gap-3"><Button type="submit" loading={act.busy} disabled={title.trim().length < 2 || (!about && !edit && kind === "tenant" && !salonId)}>ذخیره</Button><TextButton onClick={onClose}>انصراف</TextButton></div>
      </form>
    </Modal>
  );
}

/** The small "remind me" link placed on a record. */
export function RemindButton({ about }: { about: ReminderAbout & { label: string } }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <TextButton onClick={() => setOpen(true)}>{saved ? "یادآوری ثبت شد ✓" : "ثبت یادآوری"}</TextButton>
      {open && <ReminderForm about={about} onClose={() => setOpen(false)} onSaved={() => setSaved(true)} />}
    </>
  );
}
