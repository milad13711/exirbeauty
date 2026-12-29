"use client";
// Birthdays and occasions on screen: the banner of the day, and the theme colour of an occasion.
import { useEffect } from "react";
import { Cake, PartyPopper } from "lucide-react";
import { people, type DayEvent } from "@/lib/peopleApi";
import { useEntitlements } from "@/lib/entitlements";
import { setOccasionColor } from "@/lib/liveBrand";
import { todayLocal } from "@/lib/fmt";
import { useQuery } from "@/lib/useQuery";

export const eventText = (e: DayEvent) => (e.kind === "occasion" || e.kind === "anniversary" ? e.title : `تولد ${e.title}${e.kind === "staff" ? " (همکار)" : ""}`);

export function useDayEvents(from: string, to: string) {
  const on = useEntitlements().isActive("people");
  return useQuery(() => (on ? people.events(from, to).catch(() => [] as DayEvent[]) : Promise.resolve([] as DayEvent[])), [on, from, to]).data ?? [];
}

export function DayBanner({ events }: { events: DayEvent[] }) {
  if (!events.length) return null;
  return (
    <ul className="mb-3 space-y-1.5 rounded-2xl bg-rosesoft p-3 text-sm font-bold text-rosedeep">
      {events.map((e) => <li key={`${e.kind}:${e.id}`} className="flex items-center gap-2">{e.kind === "occasion" || e.kind === "anniversary" ? <PartyPopper size={16} /> : <Cake size={16} />}{eventText(e)}</li>)}
    </ul>
  );
}

/** Mounted once in the shell: on an occasion the whole app takes its colour. */
export function OccasionTheme() {
  const today = todayLocal();
  const color = useDayEvents(today, today).find((e) => e.color)?.color ?? null;
  useEffect(() => { setOccasionColor(color); return () => setOccasionColor(null); }, [color]);
  return null;
}
