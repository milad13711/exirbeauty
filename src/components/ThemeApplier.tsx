"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useDB } from "@/lib/db";
import { useDark } from "@/lib/mode";
import { useLiveBrand } from "@/lib/liveBrand";
import { BASE } from "@/lib/basePath";
import { themeByColor } from "@/lib/themes";
import { brandOf, colorFor, DEFAULT_COLOR, makeIcon, palette } from "@/lib/theme";

type Scope = "app" | "portal" | "staff" | null;
export const scopeOf = (path: string): Scope => {
  if (/^\/(admin|store|explore|login|signup)(\/|$)/.test(path)) return null;
  if (/^\/my(\/|$)/.test(path)) return "staff";
  return /^\/(me|book)(\/|$)/.test(path) ? "portal" : "app";
};

// رویداد نصب اپ (Android/Chrome) برای دکمه‌ی «نصب»
type Deferred = Event & { prompt: () => Promise<void> };
export const installState: { ev: Deferred | null } = { ev: null };
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installState.ev = e as Deferred; window.dispatchEvent(new Event("exir-install")); });
}

function setLink(rel: string, href: string, extra: Record<string, string> = {}) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]${extra.sizes ? `[sizes="${extra.sizes}"]` : ""}`);
  if (!el) { el = document.createElement("link"); el.rel = rel; document.head.appendChild(el); }
  Object.entries(extra).forEach(([k, v]) => el!.setAttribute(k, v));
  el.href = href;
}
function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) { el = document.createElement("meta"); el.name = name; document.head.appendChild(el); }
  el.content = content;
}

/** رنگ و برند تننت را روی کل صفحه اعمال می‌کند و مانیفست نصب (PWA) را برای همان سالن/مشتری می‌سازد */
export function ThemeApplier() {
  const path = usePathname();
  const db = useDB();
  const scope = scopeOf(path);
  const dark = useDark();
  const b = brandOf(db.salon);
  const live = useLiveBrand();
  const color = scope ? (live && scope === "app" ? live : colorFor(b, scope === "staff" ? "app" : scope)) : DEFAULT_COLOR;
  const name = db.salon.name;
  const appName = (b.appName || name).trim();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    // A built-in palette is plain CSS; any other colour (e.g. an occasion's) is derived from it.
    const preset = themeByColor(color);
    if (preset) root.dataset.palette = preset.id; else delete root.dataset.palette;
    const vars: Record<string, string> = dark ? palette(color, true) : preset ? {} : palette(color);
    const keys = ["--rose", "--rose-deep", "--rose-soft", "--grad-rose", "--bg", "--surface", "--surface-2", "--line", "--ink", "--ink-2", "--ink-3", "--plum", "--grad-plum"];
    keys.forEach((k) => root.style.removeProperty(k));
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    setMeta("theme-color", vars["--bg"] ?? "#ffffff");
  }, [color, dark]);

  useEffect(() => {
    if (!scope) return;
    let dead = false;
    let url = "";
    (async () => {
      try {
        const own = (f: string) => `${location.origin}${BASE}/brand/${f}`;
        const [i192, i512, iMask, apple] = b.logo
          ? await Promise.all([makeIcon(192, color, appName, b.logo), makeIcon(512, color, appName, b.logo), makeIcon(512, color, appName, b.logo, true), makeIcon(180, color, appName, b.logo)])
          : [own("icon-192.png"), own("icon-512.png"), own("icon-maskable-512.png"), own("icon-192.png")];
        if (dead) return;
        const portal = scope === "portal";
        const staff = scope === "staff";
        const origin = location.origin + BASE;
        // The installed app carries the product name; only the customer portal is branded as the salon.
        const APP = "EX Beauty";
        const manifest = {
          name: portal ? `${name} — پنل مشتری` : APP, short_name: portal ? name : APP, lang: "fa", dir: "rtl",
          start_url: `${origin}${portal ? "/me" : staff ? "/my" : "/dashboard"}`, scope: `${origin}${portal ? "/me" : staff ? "/my" : "/"}`, id: `${origin}${portal ? "/me" : staff ? "/my" : "/"}`,
          display: "standalone", orientation: "portrait", background_color: "#ffffff", theme_color: color,
          icons: [{ src: i192, sizes: "192x192", type: "image/png" }, { src: i512, sizes: "512x512", type: "image/png" }, { src: iMask, sizes: "512x512", type: "image/png", purpose: "maskable" }],
        };
        url = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }));
        setLink("manifest", url);
        setLink("apple-touch-icon", apple, { sizes: "180x180" });
        setLink("icon", i192, { sizes: "192x192", type: "image/png" });
        setMeta("apple-mobile-web-app-capable", "yes");
        setMeta("mobile-web-app-capable", "yes");
        setMeta("apple-mobile-web-app-title", portal ? name : APP);
        setMeta("apple-mobile-web-app-status-bar-style", "default");
      } catch { /* نصب اپ اختیاری است */ }
    })();
    return () => { dead = true; if (url) setTimeout(() => URL.revokeObjectURL(url), 2000); };
  }, [scope, color, appName, name, b.logo]);

  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {}); }, []);
  return null;
}
