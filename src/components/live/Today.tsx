"use client";
import { CalendarDays, Scissors, Store, UserRound, Users, LifeBuoy } from "lucide-react";
import { HomeHero, QuickTiles, TodayCard, useToday } from "./Home";

/** The free plan's home: one question («who is coming today?») and one action («new appointment»). */
export function Today() {
  const today = useToday();
  return (
    <div className="space-y-4">
      <HomeHero today={today} />
      <QuickTiles items={[
        { href: "/calendar", label: "نوبت‌دهی", icon: CalendarDays },
        { href: "/customers", label: "مشتریان", icon: Users },
        { href: "/services", label: "خدمات", icon: Scissors },
        { href: "/staff", label: "متخصص", icon: UserRound },
        { href: "/salon", label: "سالن من", icon: Store },
        { href: "/support", label: "پشتیبانی", icon: LifeBuoy },
      ]} />
      <TodayCard today={today} />
    </div>
  );
}
