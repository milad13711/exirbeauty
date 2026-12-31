// A customer's yearly occasion, kept as readable text: «سالگرد ازدواج: ۲۲ اردیبهشت».
import { JALALI_MONTHS } from "./jalali";
import { fa } from "@/design/format";

export type CustomerOccasion = { title: string; jm: number; jd: number }; // jm = 0: no date yet

const faDigits = "۰۱۲۳۴۵۶۷۸۹";
export function parseOccasion(s: string): CustomerOccasion {
  const m = /^(.*?)\s*:\s*([۰-۹0-9]{1,2})\s+(\S+)$/.exec(s.trim());
  const jm = m ? JALALI_MONTHS.indexOf(m[3]) + 1 : 0;
  const jd = m ? Number(m[2].replace(/[۰-۹]/g, (d) => String(faDigits.indexOf(d)))) : 0;
  return jm && jd >= 1 && jd <= 31 ? { title: m![1].trim(), jm, jd } : { title: s.trim(), jm: 0, jd: 0 };
}
export const formatOccasion = (o: CustomerOccasion) => (o.jm ? `${o.title.trim()}: ${fa(o.jd)} ${JALALI_MONTHS[o.jm - 1]}` : o.title.trim());
