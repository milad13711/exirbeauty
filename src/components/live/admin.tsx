"use client";
// Small pieces shared by the platform-admin screens.
import { useState } from "react";
import { Badge, type Tone } from "@/components/ui";
import { ErrorNote, Spinner } from "@/components/live/ui";
import { errorText } from "@/lib/api";
import type { SalonState } from "@/lib/adminApi";

export const STATE: Record<SalonState, { label: string; tone: Tone }> = {
  ACTIVE: { label: "اشتراک فعال", tone: "sage" }, TRIAL: { label: "آزمایشی", tone: "sky" }, FREE: { label: "رایگان", tone: "neutral" },
  EXPIRED: { label: "منقضی", tone: "amber" }, CANCELED: { label: "لغوشده", tone: "danger" }, SUSPENDED: { label: "تعلیق", tone: "danger" },
};
export const StateBadge = ({ state }: { state: SalonState }) => <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>;

export const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" }) : "—");
export const dayTime = (iso: string) => new Date(iso).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short" });

/** Loading and error states for a screen built on one query. */
export function Loaded<T>({ q, children }: { q: { data: T | null; error: unknown; reload: () => void }; children: (data: T) => React.ReactNode }) {
  if (q.data) return <>{children(q.data)}</>;
  if (q.error) return <ErrorNote message={errorText(q.error)} onRetry={() => void q.reload()} />;
  return <Spinner />;
}

/** Runs one admin action: one at a time, with its error or confirmation shown by <Notice/>. */
export function useAction(after?: () => unknown) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (fn: () => Promise<unknown>, ok = "ذخیره شد") => {
    setBusy(true); setNote(null);
    try { await fn(); await after?.(); setNote({ ok: true, text: ok }); return true; }
    catch (e) { setNote({ ok: false, text: errorText(e) }); return false; }
    finally { setBusy(false); }
  };
  return { busy, note, run };
}
export function Notice({ note }: { note: { ok: boolean; text: string } | null }) {
  if (!note) return null;
  return <p role={note.ok ? "status" : "alert"} className={`mb-3 rounded-xl p-3 text-sm ${note.ok ? "bg-sagesoft text-sage" : "bg-dangersoft text-danger"}`}>{note.text}</p>;
}

/** A spreadsheet-friendly file (the BOM keeps Persian readable in Excel). */
export function downloadCsv(name: string, head: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = String(v ?? "");
    // A salon name beginning with = or + must not run as a formula.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob(["\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}
