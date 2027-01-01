"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, DataTable, Field, FormActions, FormGrid, PageTitle, TextButton, Toggle, fieldCls } from "@/components/ui";
import { Chip, Modal } from "@/components/live/ui";
import { Loaded, Notice, dayTime, useAction } from "@/components/live/admin";
import { adminApi, type AutoMessage, type MessageInput } from "@/lib/adminApi";
import { crm } from "@/lib/crmApi";
import { faNum } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

/** When each kind is sent, and what its number of days means. */
const KIND: Record<MessageInput["trigger"], { label: string; days?: string; when: (d: number) => string }> = {
  EXPIRING: { label: "پیش از پایان اشتراک", days: "چند روز مانده به پایان", when: (d) => `${faNum(d)} روز مانده` },
  EXPIRED: { label: "پایان اشتراک", days: "چند روز بعد از پایان (۰ = همان روز)", when: (d) => (d ? `${faNum(d)} روز بعد از پایان` : "روز پایان") },
  FIRST_PURCHASE: { label: "تبریک اولین خرید", when: () => "بلافاصله بعد از خرید" },
  RENEWAL: { label: "تبریک تمدید یا تغییر پلن", when: () => "بلافاصله بعد از پرداخت" },
  EXTRA_PURCHASE: { label: "تشکر از خرید ماژول و پیامک", when: () => "بلافاصله بعد از پرداخت" },
  TIPS_FREE: { label: "انگیزشی برای رایگان‌ها", days: "فاصله از پیام انگیزشی قبلی (روز)", when: (d) => `هر ${faNum(d)} روز، به نوبت` },
  TIPS_PAID: { label: "انگیزشی برای پلن‌دارها", days: "فاصله از پیام انگیزشی قبلی (روز)", when: (d) => `هر ${faNum(d)} روز، به نوبت` },
};
const LINKS = [["", "بدون لینک"], ["/settings?tab=plan", "تمدید و تغییر پلن"], ["/dashboard", "صفحه‌ی خانه"], ["/calendar", "تقویم"], ["/customers", "مشتریان"], ["/sms", "پیامک"], ["/modules", "ماژول‌ها"], ["/support", "پشتیبانی"]] as const;
const BLANK: MessageInput = { name: "", trigger: "TIPS_FREE", days: 7, title: "", body: "", href: "", sms: false, enabled: true };

export default function AdminMessages() {
  const me = useQuery(() => crm.me(), []);
  const q = useQuery(adminApi.autoMessages, []);
  const sends = useQuery(adminApi.autoHistory, []);
  const [tab, setTab] = useState<"list" | "history">("list");
  const [edit, setEdit] = useState<{ id: string | null; m: MessageInput } | null>(null);
  const act = useAction(q.reload);
  const canEdit = me.data?.role === "SUPER_ADMIN";
  const input = (m: AutoMessage): MessageInput => ({ name: m.name, trigger: m.trigger as MessageInput["trigger"], days: m.days, title: m.title, body: m.body, href: m.href, sms: m.sms, enabled: m.enabled });
  return (
    <>
      <PageTitle title="پیام‌های خودکار" sub="یادآوری تمدید، تبریک خرید و پیام‌های انگیزشی؛ بین ساعت ۹ تا ۲۱ فرستاده می‌شوند" actions={canEdit ? <TextButton onClick={() => setEdit({ id: null, m: BLANK })}>+ پیام تازه</TextButton> : undefined} />
      <div className="mb-3 flex gap-2"><Chip active={tab === "list"} onClick={() => setTab("list")}>پیام‌ها</Chip><Chip active={tab === "history"} onClick={() => { setTab("history"); void sends.reload(); }}>تاریخچه‌ی ارسال</Chip></div>
      {!edit && <Notice note={act.note} />}
      {tab === "list" ? (
        <Loaded q={q}>{(list) => (
          <Card>
            <ul className="divide-y divide-line">
              {list.map((m) => {
                const k = KIND[m.trigger as MessageInput["trigger"]];
                return (
                  <li key={m.id} className="flex items-start gap-3 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm"><b>{m.name}</b><Badge tone="neutral">{k.label}</Badge>{m.sms && <Badge tone="amber">با پیامک</Badge>}</p>
                      <p className="mt-1 text-sm leading-7 text-ink2">{m.title} — {m.body}</p>
                      <p className="mt-1 text-xs text-ink3">{k.when(m.days)} · {faNum(m.sent)} ارسال{m.lastSent ? ` · آخرین: ${dayTime(m.lastSent)}` : ""}</p>
                      {canEdit && <TextButton onClick={() => setEdit({ id: m.id, m: input(m) })}>ویرایش</TextButton>}
                    </div>
                    {canEdit ? <Toggle on={m.enabled} label={`فعال بودن ${m.name}`} onChange={(v) => void act.run(() => adminApi.editAuto(m.id, { enabled: v }), v ? "فعال شد" : "متوقف شد")} /> : <Badge tone={m.enabled ? "sage" : "neutral"}>{m.enabled ? "فعال" : "متوقف"}</Badge>}
                  </li>
                );
              })}
              {!list.length && <li className="p-5 text-sm text-ink3">پیامی تعریف نشده است.</li>}
            </ul>
          </Card>
        )}</Loaded>
      ) : (
        <Loaded q={sends}>{(rows) => (
          <Card>
            {!rows.length ? <p className="p-5 text-sm text-ink3">هنوز پیامی فرستاده نشده است.</p> : (
              <DataTable rows={rows} keyOf={(r) => r.id}
                columns={[
                  { head: "تاریخ", cell: (r) => dayTime(r.createdAt) },
                  { head: "سالن", cell: (r) => <Link href={`/admin/tenants/${r.tenantId}`} className="font-bold">{r.salon}</Link> },
                  { head: "پیام", cell: (r) => <><b>{r.messageName}</b><span className="block text-xs text-ink3">{r.body}</span></> },
                  { head: "پیامک", cell: (r) => SMS[r.sms] },
                ]}
                mobile={(r) => <div className="px-4 py-3 text-sm"><p className="flex justify-between gap-2"><b>{r.salon}</b><span className="text-xs text-ink3">{dayTime(r.createdAt)}</span></p><p className="text-xs text-ink2">{r.messageName} · پیامک: {SMS[r.sms]}</p></div>} />
            )}
          </Card>
        )}</Loaded>
      )}
      {edit && <Editor key={edit.id ?? "new"} start={edit.m} id={edit.id} act={act} onClose={() => setEdit(null)} />}
    </>
  );
}

const SMS: Record<string, string> = { NONE: "—", SENT: "فرستاده شد", FAILED: "ناموفق" };

function Editor({ id, start, act, onClose }: { id: string | null; start: MessageInput; act: ReturnType<typeof useAction>; onClose: () => void }) {
  const [m, setM] = useState(start);
  const set = <K extends keyof MessageInput>(k: K, v: MessageInput[K]) => setM((x) => ({ ...x, [k]: v }));
  const save = async () => { if (await act.run(() => (id ? adminApi.editAuto(id, m) : adminApi.createAuto(m)))) onClose(); };
  const remove = async () => { if (id && window.confirm(`پیام «${m.name}» حذف شود؟ تاریخچه‌ی ارسال‌هایش می‌ماند.`) && (await act.run(() => adminApi.deleteAuto(id), "حذف شد"))) onClose(); };
  return (
    <Modal title={id ? "ویرایش پیام" : "پیام تازه"} onClose={onClose} wide>
      <FormGrid>
        <Field label="نام (فقط برای شما)" wide><input className={fieldCls} maxLength={60} value={m.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="چه زمانی"><select className={fieldCls} value={m.trigger} onChange={(e) => set("trigger", e.target.value as MessageInput["trigger"])}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        {KIND[m.trigger].days && <Field label={KIND[m.trigger].days!}><input type="number" min={0} max={365} className={fieldCls} value={m.days} onChange={(e) => set("days", Math.max(0, Math.min(365, Number(e.target.value) || 0)))} /></Field>}
        <Field label="عنوان" wide><input className={fieldCls} maxLength={80} value={m.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="متن" wide hint="{name} نام مدیر · {salon} سالن · {plan} پلن · {days} روز مانده · {date} تاریخ پایان"><textarea rows={4} maxLength={400} className={fieldCls} value={m.body} onChange={(e) => set("body", e.target.value)} /></Field>
        <Field label="لینک پیام (در پیامک هم می‌آید)"><select className={fieldCls} value={m.href} onChange={(e) => set("href", e.target.value)}>{LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" className="size-4 accent-[#b4536f]" checked={m.sms} onChange={(e) => set("sms", e.target.checked)} /> پیامک هم برود (هزینه دارد)</label>
        <div className="form-wide"><Notice note={act.note} /></div>
        <FormActions>
          {id && <TextButton onClick={() => void remove()}>حذف</TextButton>}
          <Button disabled={act.busy} onClick={() => void save()}>ذخیره</Button>
        </FormActions>
      </FormGrid>
    </Modal>
  );
}
