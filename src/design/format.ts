// FOUNDATION — how numbers and money look everywhere. Change the digits, separator or currency word here.

export const DIGITS = "۰۱۲۳۴۵۶۷۸۹"; // use "0123456789" for Latin digits
export const GROUP = "٬"; // thousands separator
export const CURRENCY = "تومان";

/** Turns the digits of any text into the app's digits. */
export const fa = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[+d]);
/** 1470000 → «۱٬۴۷۰٬۰۰۰» */
export const num = (n: number) => fa(n.toLocaleString("en-US").replace(/,/g, GROUP));
export const toman = (n: number) => `${num(n)} ${CURRENCY}`;
/** Short form for tiles and lists: «۱٫۵ میلیون»، «۲۵۰ هزار» */
export const shortToman = (n: number) =>
  Math.abs(n) >= 1_000_000 ? `${fa((n / 1_000_000).toFixed(1).replace(/\.0$/, "").replace(".", "٫"))} میلیون` : Math.abs(n) >= 1000 ? `${fa(Math.round(n / 1000))} هزار` : fa(n);
