import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/design/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-10">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+1rem)]">
        <Link href="/" aria-label="اکسیر بیوتی"><Logo height={38} /></Link>
        <Link href="/" className="btn-glass flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-medium"><ArrowRight size={14} />صفحه‌ی اصلی</Link>
      </header>
      <div className="page-in mx-auto max-w-2xl px-4 pt-8">{children}</div>
    </div>
  );
}
