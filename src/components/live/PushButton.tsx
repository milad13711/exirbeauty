"use client";
import { useState } from "react";
import { BellRing } from "lucide-react";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";

const key = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Asks this device for permission and registers it for the salon's phone notices. */
export function PushButton() {
  const [msg, setMsg] = useState("");
  async function enable() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setMsg("این مرورگر اعلان را پشتیبانی نمی‌کند؛ در آیفون ابتدا اپ را به صفحه‌ی اصلی اضافه کنید.");
      if ((await Notification.requestPermission()) !== "granted") return setMsg("اجازه‌ی اعلان داده نشد.");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key((await crm.pushKey()).publicKey) });
      await crm.pushSubscribe(sub.endpoint);
      setMsg("اعلان روی این دستگاه فعال شد.");
    } catch (e) { setMsg(e instanceof DOMException ? "فعال‌سازی ممکن نشد؛ اتصال اینترنت را بررسی کنید." : errorText(e)); }
  }
  return (
    <span className="inline-block text-xs">
      <button type="button" onClick={() => void enable()} className="flex cursor-pointer items-center gap-1.5 font-bold text-rose"><BellRing size={14} />فعال‌کردن اعلان روی گوشی</button>
      {msg && <span role="status" className="mt-1 block leading-6 text-ink3">{msg}</span>}
    </span>
  );
}
