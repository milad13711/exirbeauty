/* eslint-disable @next/next/no-img-element */
import { withBase } from "@/lib/basePath";

/** The platform logo (cut from Logo/IMG_4993.PNG). "mark" is EX with the face, "wordmark" adds BEAUTY.
 *  A light-ink copy takes over in dark mode. A salon's own uploaded logo is BrandMark's job, not this. */
export function Logo({ variant = "wordmark", height = 36, className = "" }: { variant?: "mark" | "wordmark"; height?: number; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 ${className}`} style={{ height }}>
      <img src={withBase(`/brand/${variant}.png`)} alt="Exir Beauty" className="logo-on-light h-full w-auto" />
      <img src={withBase(`/brand/${variant}-light.png`)} alt="Exir Beauty" className="logo-on-dark h-full w-auto" />
    </span>
  );
}

/** The square app icon, for tiles: splash screen, and salons without a logo of their own. */
export function AppIcon({ size = 36, className = "" }: { size?: number; className?: string }) {
  return <img src={withBase("/brand/icon-192.png")} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }} className={`shrink-0 ${className}`} />;
}
