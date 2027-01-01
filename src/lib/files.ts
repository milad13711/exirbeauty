"use client";
// Reading a picked file for a JSON upload, and saving a file the server returned as base64.
import { shrinkImage } from "./media";
import type { SmsFile } from "./crmApi";

const read = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(new Error("خواندن فایل ممکن نشد")); r.readAsDataURL(b); });

export async function toUpload(file: File): Promise<SmsFile> {
  if (file.type.startsWith("image/")) {
    const [head, data] = (await shrinkImage(file, 1600)).split(",");
    return { name: file.name, mime: head.slice(5, head.indexOf(";")), data };
  }
  if (file.size > 2_000_000) throw new Error("حجم هر فایل حداکثر ۲ مگابایت است");
  return { name: file.name, mime: file.type, data: await read(file) };
}

export function saveFile(f: SmsFile) {
  const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: f.mime }));
  const a = Object.assign(document.createElement("a"), { href: url, download: f.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
/** Keeps the header's credit chip honest after anything that may have spent or added credit. */
export const smsChanged = () => window.dispatchEvent(new Event("sms-changed"));
