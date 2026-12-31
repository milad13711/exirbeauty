import Link from "next/link";
import { Logo } from "@/design/Logo";

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="glass border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 lg:px-8">
          <Link href="/explore" className="flex items-center gap-2 font-extrabold"><Logo variant="mark" height={30} />اکس بیوتی · یافتن متخصص زیبایی</Link>
          <Link href="/login" className="text-xs text-ink3 hover:text-ink">ورود سالن‌داران</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 lg:px-8">{children}</main>
      <footer className="pb-8 text-center text-xs text-ink3">مارکت‌پلیس متخصص‌های زیبایی اکس بیوتی</footer>
    </div>
  );
}
