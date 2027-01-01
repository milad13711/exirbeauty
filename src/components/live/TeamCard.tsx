"use client";
// Who may sign in to the admin panel. Shown to super admins only.
import { useState } from "react";
import { Badge, Button, Card, CardHead, Field, FormGrid, TextButton, fieldCls } from "@/components/ui";
import { Chip, Modal } from "@/components/live/ui";
import { Loaded, Notice, useAction } from "@/components/live/admin";
import { adminApi, type Member } from "@/lib/adminApi";
import { useQuery } from "@/lib/useQuery";

const ROLE = { ADMIN: "پشتیبان", SUPER_ADMIN: "مدیر ارشد" } as const;

function MemberForm({ m, self, onClose, onSaved }: { m?: Member; self: boolean; onClose: () => void; onSaved: () => unknown }) {
  const plans = useQuery(adminApi.plans, []);
  const [name, setName] = useState(m?.name ?? "");
  const [email, setEmail] = useState(m?.email ?? "");
  const [phone, setPhone] = useState(m?.phone ?? "");
  const [role, setRole] = useState<"ADMIN" | "SUPER_ADMIN">(m?.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN");
  const [supportPlans, setPlans] = useState<string[]>(m?.supportPlans ?? []);
  const act = useAction(onSaved);
  const done = async (fn: () => Promise<unknown>) => { if (await act.run(fn)) onClose(); };
  const body = { name, email, phone, supportPlans, ...(self ? {} : { role }) };
  return (
    <Modal title={m ? "ویرایش کاربر" : "کاربر تازه"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void done(() => (m ? adminApi.editMember(m.id, body) : adminApi.addMember({ ...body, role }))); }}>
        <Notice note={act.note?.ok ? null : act.note} />
        <FormGrid>
          <Field label="نام"><input className={fieldCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="موبایل (برای کد ورود)"><input className={fieldCls} dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="ایمیل"><input className={fieldCls} dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {!self && <Field label="نقش"><select className={fieldCls} value={role} onChange={(e) => setRole(e.target.value as "ADMIN")}><option value="ADMIN">پشتیبان</option><option value="SUPER_ADMIN">مدیر ارشد</option></select></Field>}
        </FormGrid>
        <div>
          <p className="mb-1.5 text-xs font-bold text-ink2">پشتیبان کدام پلن‌هاست؟ (هیچ‌کدام = همه)</p>
          <div className="flex flex-wrap gap-2">{(plans.data ?? []).map((p) => <Chip key={p.code} active={supportPlans.includes(p.code)} onClick={() => setPlans((l) => (l.includes(p.code) ? l.filter((c) => c !== p.code) : [...l, p.code]))}>{p.title}</Chip>)}</div>
        </div>
        {!m && <p className="text-xs leading-6 text-ink3">رمز را خود کاربر تعیین می‌کند: در صفحه‌ی ورود مدیر «بار اول است؟» را بزند و ایمیلش را وارد کند.</p>}
        <div className="flex items-center gap-3"><Button type="submit" loading={act.busy} disabled={!name.trim() || !email.trim() || !phone.trim()}>ذخیره</Button><TextButton onClick={onClose}>انصراف</TextButton></div>
        {m && !self && (
          <div className="flex flex-wrap gap-4 border-t border-line pt-3">
            <TextButton onClick={() => { if (window.confirm("رمز این کاربر پاک شود؟ باید در صفحه‌ی ورود دوباره رمز بسازد.")) void done(() => adminApi.editMember(m.id, { resetPassword: true })); }}>تغییر رمز (ساخت رمز تازه)</TextButton>
            <TextButton onClick={() => void done(() => adminApi.editMember(m.id, { active: !m.active }))}>{m.active ? "غیرفعال کردن" : "فعال کردن"}</TextButton>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function TeamCard({ me }: { me: string }) {
  const q = useQuery(adminApi.team, []);
  const plans = useQuery(adminApi.plans, []);
  const [form, setForm] = useState<{ m?: Member } | null>(null);
  const title = (code: string) => plans.data?.find((p) => p.code === code)?.title ?? code;
  return (
    <Card>
      <CardHead title="تیم پشتیبانی و مدیران" action={<TextButton onClick={() => setForm({})}>+ کاربر تازه</TextButton>} />
      <Loaded q={q}>{(rows) => (
        <ul className="divide-y divide-line">
          {rows.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold">{m.name}<Badge>{ROLE[m.role as keyof typeof ROLE]}</Badge>{!m.active && <Badge tone="danger">غیرفعال</Badge>}{m.active && !m.hasPassword && <Badge tone="amber">هنوز رمز نساخته</Badge>}</p>
                <p className="truncate text-xs text-ink3">{m.email} · پلن‌ها: {m.supportPlans.length ? m.supportPlans.map(title).join("، ") : "همه"}</p>
              </div>
              <TextButton onClick={() => setForm({ m })}>ویرایش</TextButton>
            </li>
          ))}
        </ul>
      )}</Loaded>
      {form && <MemberForm m={form.m} self={form.m?.id === me} onClose={() => setForm(null)} onSaved={q.reload} />}
    </Card>
  );
}
