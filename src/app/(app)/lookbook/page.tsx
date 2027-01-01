"use client";
import { useState } from "react";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardHead, Field, PageTitle, TextButton, EmptyState, fieldCls } from "@/components/ui";
import { LiveGate } from "@/components/live/LiveGate";
import { ErrorNote, Modal, Spinner } from "@/components/live/ui";
import { styleExtra } from "@/components/StylePicker";
import { ask } from "@/components/ConfirmHost";
import { crm, type Service, type Style } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { uploadImage } from "@/lib/media";
import { digits } from "@/lib/validate";
import { faNum } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

const num = (s: string) => Number(digits(s).replace(/\D/g, "")) || 0;

function StyleForm({ service, initial, onClose, onSaved }: { service: Service; initial: Style | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [price, setPrice] = useState(initial ? String(initial.priceDelta) : "");
  const [minutes, setMinutes] = useState(initial ? String(initial.durationDelta) : "");
  const [image, setImage] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const url = image?.url ?? initial?.url;

  async function choose(file?: File) {
    if (!file) return;
    setBusy(true); setErr("");
    try { setImage(await uploadImage(file)); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  async function save() {
    if (title.trim().length < 2) return setErr("نام مدل را وارد کنید.");
    if (!initial && !image) return setErr("عکس نمونه را انتخاب کنید.");
    setBusy(true); setErr("");
    const body = { title: title.trim(), priceDelta: num(price), durationDelta: num(minutes) };
    try {
      if (initial) await crm.updateStyle(initial.id, body); else await crm.createStyle({ ...body, serviceId: service.id, mediaId: image!.id });
      onSaved(); onClose();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal title={initial ? "ویرایش مدل" : `مدل تازه برای ${service.name}`} onClose={onClose}>
      <div className="space-y-3">
        {!initial ? (
          <label className="grid aspect-video cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-surface2 text-sm text-ink3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {url ? <img src={url} alt="" className="size-full object-contain" /> : <span className="flex flex-col items-center gap-1"><ImagePlus size={22} />انتخاب عکس نمونه</span>}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
        ) : null}
        <Field label="نام مدل"><input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldCls} /></Field>
        <div className="form-grid">
          <Field label="مبلغ اضافه (تومان)"><input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" placeholder="۰" className={fieldCls} /></Field>
          <Field label="زمان اضافه (دقیقه)"><input value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" placeholder="۰" className={fieldCls} /></Field>
        </div>
        {err && <ErrorNote message={err} />}
        <div className="flex gap-2"><Button onClick={save} disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره"}</Button><Button variant="ghost" onClick={onClose}>انصراف</Button></div>
      </div>
    </Modal>
  );
}

function Page() {
  const services = useQuery(() => crm.services(), []);
  const styles = useQuery(() => crm.styles(), []);
  const [edit, setEdit] = useState<{ service: Service; style: Style | null } | null>(null);
  const [err, setErr] = useState("");
  const list = (services.data ?? []).filter((s) => s.active);

  async function remove(s: Style) {
    if (!(await ask(`مدل «${s.title}» حذف شود؟ نوبت‌های قبلی دست‌نخورده می‌مانند.`))) return;
    try { await crm.deleteStyle(s.id); await styles.reload(); } catch (e) { setErr(errorText(e)); }
  }

  return (
    <>
      <PageTitle title="گالری مدل‌ها" sub={`${faNum(styles.data?.length ?? 0)} مدل؛ مشتری هنگام رزرو یکی را انتخاب می‌کند`} />
      {(styles.error || err) && <div className="mb-3"><ErrorNote message={err || errorText(styles.error)} onRetry={styles.reload} /></div>}
      {(services.loading && !services.data) || (styles.loading && !styles.data) ? <Spinner /> : (
        <div className="space-y-4">
          {list.map((svc) => {
            const mine = (styles.data ?? []).filter((s) => s.serviceId === svc.id);
            return (
              <Card key={svc.id} className="overflow-hidden">
                <CardHead title={svc.name} />
                <div className="px-5 pb-4">
                  {mine.length > 0 && (
                    <div className="mb-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                      {mine.map((s) => (
                        <figure key={s.id} className="overflow-hidden rounded-xl border border-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={s.url} alt={s.title} loading="lazy" className="aspect-square w-full object-cover" />
                          <figcaption className="px-2.5 py-2">
                            <b className="block truncate text-[12.5px]">{s.title}</b><span className="block text-[11px] text-ink3">{styleExtra(s)}</span>
                            <span className="mt-1 flex justify-end gap-1">
                              <button aria-label={`ویرایش ${s.title}`} onClick={() => setEdit({ service: svc, style: s })} className="grid size-8 cursor-pointer place-items-center rounded-full text-ink3 hover:bg-surface2"><Pencil size={14} /></button>
                              <button aria-label={`حذف ${s.title}`} onClick={() => remove(s)} className="grid size-8 cursor-pointer place-items-center rounded-full text-ink3 hover:bg-surface2"><Trash2 size={14} /></button>
                            </span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  <TextButton onClick={() => setEdit({ service: svc, style: null })}><Plus size={14} />مدل تازه</TextButton>
                </div>
              </Card>
            );
          })}
          {!list.length && <EmptyState>اول در «منوی خدمات» یک خدمت تعریف کنید.</EmptyState>}
        </div>
      )}
      {edit && <StyleForm service={edit.service} initial={edit.style} onClose={() => setEdit(null)} onSaved={styles.reload} />}
    </>
  );
}

export default function Lookbook() {
  return <LiveGate><Page /></LiveGate>;
}
