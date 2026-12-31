// FOUNDATION — the decorative pieces that give the app its salon character. Colours come from foundation.css.
import clsx from "clsx";

/** A four-point sparkle. */
export function Sparkle({ size = 14, className }: { size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={clsx("shrink-0 fill-current", className)}><path d="M12 0c1.1 6.6 5.4 10.9 12 12-6.6 1.1-10.9 5.4-12 12-1.1-6.6-5.4-10.9-12-12C6.6 10.9 10.9 6.6 12 0Z" /></svg>;
}
