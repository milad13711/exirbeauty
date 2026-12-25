// "Is this the same customer, typed a little differently?" — used to warn before a second record is made.
import { digits } from "./validate";

/** 09xxxxxxxxx from any of the usual spellings: Persian digits, spaces, +98 / 0098 / 98 / no leading zero. */
export const normalizePhone = (s: string) => digits(s).replace(/[^\d+]/g, "").replace(/^(\+98|0098|98(?=9\d{9}$)|(?=9\d{9}$))/, "0");

/** Ignores what Persian typists vary freely: Arabic ي/ك, hamza and madda forms, half-spaces, diacritics and spacing. */
export const normalizeName = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/[يىئ]/g, "ی").replace(/ك/g, "ک").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/[ةۀ]/g, "ه").replace(/[\u064B-\u065F\u0670\u0640\u200c-\u200f\s.\-_]/g, "");

/** Edit distance where swapping two neighbouring characters counts as one mistake. */
export function typoDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export function nameClose(a: string, b: string): boolean {
  const x = normalizeName(a), y = normalizeName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const len = Math.min(x.length, y.length);
  return len >= 4 && typoDistance(x, y) <= (len >= 8 ? 2 : 1);
}

/** One wrong or swapped digit. */
export const phoneClose = (a: string, b: string) => a !== b && a.length === 11 && b.length === 11 && typoDistance(a, b) === 1;
