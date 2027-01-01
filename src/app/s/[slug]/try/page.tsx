"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Camera, ChevronRight, Download, ImagePlus, SwitchCamera } from "lucide-react";
import { Button, Card, TextButton } from "@/components/ui";
import { Chip, ErrorNote, Spinner } from "@/components/live/ui";
import { errorText } from "@/lib/api";
import { crm } from "@/lib/crmApi";
import { shrinkImage } from "@/lib/media";
import { createPainter, type Painter } from "@/lib/tryon";
import { KIND_LABEL, TRYON_KINDS, type Shade, type TryOnKind } from "@/lib/tryonShades";
import { useQuery } from "@/lib/useQuery";

const HINT: Record<TryOnKind, string> = { LIP: "صورتتان را روبه‌روی دوربین بگیرید", BLUSH: "صورتتان را روبه‌روی دوربین بگیرید", HAIR: "موهایتان را در کادر بگیرید", NAIL: "پشت دستتان را جلوی دوربین بگیرید" };
const MAX_SIDE = 960;

function Mirror({ slug, shades }: { slug: string; shades: Shade[] }) {
  const router = useRouter();
  const asked = useSearchParams().get("kind") as TryOnKind | null;
  const [kind, setKind] = useState<TryOnKind>(asked && TRYON_KINDS.includes(asked) ? asked : "LIP");
  const list = shades.filter((s) => s.kind === kind);
  const [index, setIndex] = useState(0);
  const shade = list[Math.min(index, list.length - 1)];
  const [facing, setFacing] = useState<"user" | "environment">(asked === "NAIL" ? "environment" : "user");
  const [still, setStill] = useState(""); // a photo from the gallery instead of the camera
  const [ready, setReady] = useState<TryOnKind | null>(null);
  const [found, setFound] = useState(true);
  const [camError, setCamError] = useState(""); const [engineError, setEngineError] = useState("");
  const [shot, setShot] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const color = useRef(shade?.color ?? "#000000");
  const painter = useRef<Painter | null>(null);
  const drag = useRef<number | null>(null);
  useEffect(() => { color.current = shade?.color ?? "#000000"; }, [shade]);

  useEffect(() => {
    let off = false, made: Painter | null = null;
    createPainter(kind).then((p) => {
      if (off) return p.close();
      made = painter.current = p; setEngineError(""); setReady(kind);
    }).catch((e) => { console.error(e); if (!off) setEngineError("موتور پرو روی این گوشی بار نشد. صفحه را در کروم یا سافاری باز کنید."); });
    return () => { off = true; painter.current = null; made?.close(); };
  }, [kind]);

  useEffect(() => {
    let off = false, frame = 0, stream: MediaStream | null = null, last = 0, misses = 0;
    const video = document.createElement("video");
    const photo = new Image();
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      // About twenty frames a second is smooth enough and keeps the phone cool.
      if (now - last < 50) return;
      last = now;
      const c = canvas.current, src = still ? photo : video;
      const w = still ? photo.naturalWidth : video.videoWidth, h = still ? photo.naturalHeight : video.videoHeight;
      if (!c || !w) return;
      const r = Math.min(1, MAX_SIDE / Math.max(w, h));
      c.width = Math.round(w * r); c.height = Math.round(h * r);
      const g = c.getContext("2d")!;
      // The front camera behaves like a mirror.
      if (!still && facing === "user") { g.translate(c.width, 0); g.scale(-1, 1); }
      g.drawImage(src, 0, 0, c.width, c.height);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (!painter.current) return;
      const ok = painter.current.paint(c, color.current);
      misses = ok ? 0 : misses + 1;
      setFound(misses < 8);
    };
    if (still) { photo.src = still; frame = requestAnimationFrame(draw); }
    else {
      (navigator.mediaDevices?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false }) ?? Promise.reject(new Error("no camera")))
        .then(async (s) => {
          if (off) return s.getTracks().forEach((t) => t.stop());
          stream = s; video.srcObject = s; video.muted = true; video.playsInline = true;
          await video.play(); setCamError(""); frame = requestAnimationFrame(draw);
        })
        .catch(() => { if (!off) setCamError("دوربین باز نشد. اجازه‌ی دوربین را بدهید یا از گالری یک عکس انتخاب کنید."); });
    }
    return () => { off = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, still]);

  const step = (d: number) => setIndex((i) => (Math.min(i, list.length - 1) + d + list.length) % list.length);
  const pickKind = (k: TryOnKind) => { setKind(k); setIndex(0); setFacing(k === "NAIL" ? "environment" : "user"); };
  async function choose(file?: File) {
    if (!file) return;
    try { setStill(await shrinkImage(file, MAX_SIDE)); setCamError(""); } catch (e) { setCamError(errorText(e)); }
  }
  async function save() {
    const blob = await (await fetch(shot)).blob();
    const file = new File([blob], "ex-beauty.jpg", { type: "image/jpeg" });
    // Phones offer "save image" in the share sheet; elsewhere it downloads.
    if (navigator.canShare?.({ files: [file] })) return void navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement("a"); a.href = shot; a.download = file.name; a.click();
  }
  function attach() {
    sessionStorage.setItem(`tryon-photo:${slug}`, shot);
    router.push(`/s/${slug}`);
  }

  const loading = ready !== kind && !engineError;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold">پرو روی خودتان</h1>
        <Link href={`/s/${slug}`} className="flex items-center text-[13px] font-bold text-rose"><ChevronRight size={15} />رزرو نوبت</Link>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">{TRYON_KINDS.map((k) => <Chip key={k} active={kind === k} onClick={() => pickKind(k)}>{KIND_LABEL[k]}</Chip>)}</div>
      {engineError && <ErrorNote message={engineError} />}
      {camError && !still && <ErrorNote message={camError} />}

      {shot ? (
        <Card className="space-y-3 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot} alt={`پرو ${shade?.title ?? ""}`} className="w-full rounded-2xl" />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={attach}>ضمیمه‌ی رزرو نوبت</Button>
            <TextButton onClick={() => void save()}><Download size={15} />ذخیره در گالری گوشی</TextButton>
            <TextButton tone="muted" onClick={() => setShot("")}>دوباره</TextButton>
          </div>
        </Card>
      ) : (
        <>
          <div className="relative min-h-[45vh] touch-pan-y overflow-hidden rounded-[24px] bg-black"
            onPointerDown={(e) => { drag.current = e.clientX; }}
            onPointerUp={(e) => { const d = drag.current === null ? 0 : e.clientX - drag.current; drag.current = null; if (Math.abs(d) > 40) step(d > 0 ? 1 : -1); }}>
            <canvas ref={canvas} className="mx-auto block max-h-[62vh] max-w-full" aria-label="تصویر دوربین" />
            {loading && <div className="absolute inset-0 grid place-items-center bg-black/40"><Spinner label="در حال آماده‌سازی… بار اول کمی طول می‌کشد" /></div>}
            {!loading && !found && <p role="status" className="absolute inset-x-4 top-3 rounded-full bg-black/60 px-3 py-2 text-center text-xs text-white">{HINT[kind]}</p>}
            {shade && <p className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-xs text-white">{shade.title}</p>}
          </div>
          <div className="flex gap-3 overflow-x-auto px-1 py-1" role="radiogroup" aria-label="رنگ">
            {list.map((s, i) => <button key={s.id} type="button" role="radio" aria-checked={shade?.id === s.id} aria-label={s.title} title={s.title} onClick={() => setIndex(i)} className={clsx("size-11 shrink-0 cursor-pointer rounded-full border-2 border-white shadow-[var(--shadow-card)]", shade?.id === s.id && "ring-2 ring-ink")} style={{ background: s.color }} />)}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button disabled={loading} onClick={() => setShot(canvas.current?.toDataURL("image/jpeg", 0.86) ?? "")}><Camera size={16} />عکس بگیر</Button>
            {still ? <TextButton onClick={() => setStill("")}>برگشت به دوربین</TextButton> : <TextButton onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}><SwitchCamera size={15} />چرخش دوربین</TextButton>}
            <label className="inline-flex min-h-control-sm cursor-pointer items-center gap-1 text-[13px] font-bold text-rose"><ImagePlus size={15} />عکس از گالری<input type="file" accept="image/*" className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} /></label>
          </div>
        </>
      )}
      <p className="text-xs leading-6 text-ink3">تصویر فقط روی گوشی شما پردازش می‌شود و تا وقتی خودتان ضمیمه‌ی رزرو نکنید برای سالن فرستاده نمی‌شود. رنگ‌ها تقریبی‌اند.</p>
    </div>
  );
}

export default function TryOnPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const q = useQuery(() => crm.publicTryOn(slug), [slug]);
  if (q.data) return <Suspense fallback={null}><Mirror slug={slug} shades={q.data.shades} /></Suspense>;
  if (q.error) return <Card className="mx-auto max-w-md p-7 text-center"><h1 className="text-lg font-extrabold">پرو مجازی در دسترس نیست</h1><p className="mt-2 text-sm leading-7 text-ink2">این سالن پرو مجازی ندارد یا آدرس درست نیست.</p></Card>;
  return <Spinner />;
}
