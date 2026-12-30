import { Logo } from "@/design/Logo";

export default function SurveyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="glass border-b border-line"><div className="mx-auto flex max-w-md items-center gap-2 px-4 py-3.5 font-extrabold"><Logo variant="mark" height={30} />نظرسنجی</div></header>
      <main className="mx-auto max-w-md px-4 py-6">{children}</main>
      <footer className="pb-8 text-center text-xs text-ink3">قدرت گرفته از اکسیر بیوتی</footer>
    </div>
  );
}
