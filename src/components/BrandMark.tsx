"use client";
import { useDB } from "@/lib/db";
import { brandOf } from "@/lib/theme";
import { AppIcon } from "@/design/Logo";

/** لوگوی تننت؛ اگر لوگو آپلود نشده باشد، آیکون اکسیر بیوتی */
export function BrandMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  const db = useDB();
  const { logo } = brandOf(db.salon);
  const r = Math.round(size * 0.3);
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: r }} className={`shrink-0 bg-surface object-contain p-0.5 shadow-[var(--shadow-card)] ${className}`} />
  ) : (
    <AppIcon size={size} className={className} />
  );
}
