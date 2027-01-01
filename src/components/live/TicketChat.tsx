"use client";
// One support conversation, used by both sides; `mine` says whose bubbles sit on the reader's side.
import { useState } from "react";
import clsx from "clsx";
import { Button, fieldCls } from "@/components/ui";
import { dayTime } from "@/components/live/admin";
import type { Ticket } from "@/lib/adminApi";

export const TICKET_STATUS = { OPEN: "منتظر پاسخ", ANSWERED: "پاسخ داده‌شده", CLOSED: "بسته" } as const;

export function TicketChat({ ticket, side, busy, onSend }: { ticket: Ticket; side: "admin" | "salon"; busy: boolean; onSend: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState("");
  return (
    <div>
      <ul className="space-y-2.5">
        {ticket.messages.map((m) => (
          <li key={m.id} className={clsx("flex", m.fromAdmin === (side === "admin") ? "justify-start" : "justify-end")}>
            <div className={clsx("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm", m.fromAdmin ? "bg-rosesoft" : "bg-surface2")}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <span className="mt-1 block text-[11px] text-ink3">{m.fromAdmin ? "پشتیبانی" : m.authorName} · {dayTime(m.createdAt)}</span>
            </div>
          </li>
        ))}
      </ul>
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (body.trim().length >= 2) void onSend(body.trim()).then((ok) => { if (ok) setBody(""); }); }}>
        <textarea aria-label="متن پیام" rows={2} maxLength={2000} className={fieldCls} value={body} onChange={(e) => setBody(e.target.value)} placeholder="پیام خود را بنویسید" />
        <Button type="submit" disabled={busy || body.trim().length < 2}>ارسال</Button>
      </form>
    </div>
  );
}
