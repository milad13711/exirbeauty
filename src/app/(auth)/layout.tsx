import Link from "next/link";
import { ArrowRight, Flower2 } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-10">
      <header className="border-b border-line px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-extrabold"><span className="grid size-9 place-items-center rounded-xl bg-rose text-white"><Flower2 size={18} /></span><span className="whitespace-nowrap">اکسیر بیوتی</span></Link>
          <Link href="/" className="flex items-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-[12.5px] font-semibold text-ink2 hover:bg-surface2"><ArrowRight size={14} />صفحه‌ی اصلی</Link>
        </div>
      </header>
      <div className="page-in mx-auto max-w-2xl px-4 pt-10">{children}</div>
    </div>
  );
}
