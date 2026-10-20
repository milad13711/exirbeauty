import Link from "next/link";
import { ArrowRight, Flower2 } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-10">
      <div className="relative overflow-hidden bg-[image:var(--grad-plum)] px-4 pb-24 pt-[calc(env(safe-area-inset-top,0px)+1rem)] text-white sm:pb-28">
        <span className="pointer-events-none absolute -left-16 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(217,181,111,.4),transparent_65%)]" aria-hidden />
        <span className="pointer-events-none absolute -bottom-28 -right-10 size-80 rounded-full bg-[radial-gradient(circle,rgba(198,90,128,.5),transparent_65%)]" aria-hidden />
        <div className="relative mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold"><span className="grid size-10 place-items-center rounded-2xl bg-[image:var(--grad-rose)] shadow-[0_10px_22px_-10px_rgba(0,0,0,.6)]"><Flower2 size={20} /></span><span className="whitespace-nowrap text-[17px]">اکسیر بیوتی</span></Link>
          <div className="flex items-center gap-1">
            <Link href="/" className="flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[12.5px] font-semibold text-white/80 hover:bg-white/10"><ArrowRight size={14} />صفحه‌ی اصلی</Link>
            <span className="hidden sm:block"><ThemeToggle iconOnly /></span>
          </div>
        </div>
      </div>
      <div className="page-in relative z-10 mx-auto -mt-20 max-w-2xl px-4">
        {children}
      </div>
    </div>
  );
}
