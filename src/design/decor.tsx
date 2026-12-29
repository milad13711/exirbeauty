// FOUNDATION — the decorative pieces that give the app its salon character. Colours come from foundation.css.
import clsx from "clsx";

/** A four-point sparkle. */
export function Sparkle({ size = 14, className }: { size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={clsx("shrink-0 fill-current", className)}><path d="M12 0c1.1 6.6 5.4 10.9 12 12-6.6 1.1-10.9 5.4-12 12-1.1-6.6-5.4-10.9-12-12C6.6 10.9 10.9 6.6 12 0Z" /></svg>;
}

/** The brand mark: an original lotus line drawing. */
export function Lotus({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={clsx("shrink-0", className)}>
      <path d="M24 7c-7 8-8 20 0 31 8-11 7-23 0-31Z" />
      <path d="M17 17c-6-2-10-2-12-1 0 12 7 21 19 22" />
      <path d="M31 17c6-2 10-2 12-1 0 12-7 21-19 22" />
      <path d="M8 31c-2 1-4 2-5 3 5 6 13 7 21 4 8 3 16 2 21-4-1-1-3-2-5-3" />
    </svg>
  );
}
