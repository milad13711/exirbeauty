// Yearly days are matched in the Jalali calendar. Pure functions.
import { monthLength, ymdToJalali } from "@/lib/jalali";

/** Does a yearly day (month, day) fall on this date? 30 Esfand is kept on the 29th in non-leap years. */
export function fallsOn(jm: number, jd: number, date: string) {
  const d = ymdToJalali(date);
  return d.jm === jm && d.jd === Math.min(jd, monthLength(d.jy, jm));
}
export function birthdayOn(birth: string, date: string) {
  const b = ymdToJalali(birth);
  return fallsOn(b.jm, b.jd, date);
}
