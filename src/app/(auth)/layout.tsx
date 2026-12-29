import Link from "next/link";
import { ArrowRight, Flower2 } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-10">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+1rem)]">
        <Link href="/" className="flex items-center gap-2.5 font-extrabold"><span className="orb grid size-11 place-items-center rounded-full"><Flower2 size={20} /></span><span className="whitespace-nowrap">اکسیر بیوتی</span></Link>
        <Link href="/" className="btn-glass flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-medium"><ArrowRight size={14} />صفحه‌ی اصلی</Link>
      </header>
      <div className="page-in mx-auto max-w-2xl px-4 pt-8">{children}</div>
    </div>
  );
}
