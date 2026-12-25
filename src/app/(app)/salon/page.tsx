"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Clock, CreditCard, LifeBuoy, LogOut, Scissors, Store, User, UserCog, type LucideIcon } from "lucide-react";
import { navGroups } from "@/components/nav";
import { moduleForPath } from "@/lib/modules";
import { useEntitlements } from "@/lib/entitlements";
import { crm } from "@/lib/crmApi";
import { actions } from "@/lib/db";

type Row = { href: string; label: string; hint?: string; icon: LucideIcon };
const EVERYDAY = ["calendar", "services", "staff", "customers"];

/** «سالن من»: everything that is set up once and rarely touched, as one plain list. */
export default function MySalon() {
  const router = useRouter();
  const ent = useEntitlements();
  const rows: Row[] = [
    { href: "/services", label: "خدمات و قیمت‌ها", icon: Scissors },
    { href: "/staff", label: "متخصص", hint: "نام و ساعت کار", icon: UserCog },
    { href: "/settings?tab=hours", label: "ساعت کاری سالن", icon: Clock },
    { href: "/settings?tab=profile", label: "نام و شهر سالن", icon: Store },
    { href: "/settings?tab=me", label: "پروفایل من", icon: User },
    { href: "/settings?tab=plan", label: "پلن و ارتقا", hint: ent.tenant?.subscription?.status === "EXPIRED" ? "اشتراک تمام شده" : "رایگان", icon: CreditCard },
    { href: "/support", label: "پشتیبانی", icon: LifeBuoy },
  ];
  // Anything a salon bought as an add-on has to stay reachable.
  const extras: Row[] = navGroups.flatMap((g) => g.items).filter((i) => { const m = moduleForPath(i.href); return !!m && !EVERYDAY.includes(m.id) && ent.get(m.id)?.source === "addon" && ent.isActive(m.id); });

  async function logout() {
    await crm.logout().catch(() => {});
    actions.logout();
    router.push("/login");
  }

  return (
    <>
      <h1 className="mb-4 text-[22px] font-extrabold">سالن من</h1>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {[...rows, ...extras].map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="flex min-h-14 items-center gap-3 px-4 hover:bg-surface2">
              <r.icon size={19} className="text-rose" />
              <b className="flex-1 text-[14.5px]">{r.label}</b>
              {r.hint && <span className="text-[12px] text-ink3">{r.hint}</span>}
              <ChevronLeft size={17} className="text-ink3" />
            </Link>
          </li>
        ))}
      </ul>
      <button onClick={() => void logout()} className="mt-5 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold text-danger"><LogOut size={16} />خروج از حساب</button>
    </>
  );
}
