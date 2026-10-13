import { describe, expect, it } from "vitest";
import { jalaliToYmd, monthLength, toGregorian, toJalali, ymdToJalali } from "./jalali";

describe("jalali conversion", () => {
  it("converts known dates both ways", () => {
    expect(toJalali(2026, 3, 21)).toEqual({ jy: 1405, jm: 1, jd: 1 }); // Nowruz 1405
    expect(toJalali(2026, 10, 13)).toEqual({ jy: 1405, jm: 7, jd: 21 });
    expect(toGregorian(1403, 12, 30)).toEqual({ gy: 2025, gm: 3, gd: 20 }); // 1403 is a leap year
    expect(toJalali(1990, 3, 4)).toEqual({ jy: 1368, jm: 12, jd: 13 });
  });
  it("round-trips every day of several years", () => {
    for (let t = Date.UTC(2023, 0, 1); t < Date.UTC(2028, 0, 1); t += 86_400_000) {
      const ymd = new Date(t).toISOString().slice(0, 10);
      const j = ymdToJalali(ymd);
      expect(jalaliToYmd(j.jy, j.jm, j.jd)).toBe(ymd);
    }
  });
  it("knows month lengths and clamps impossible days", () => {
    expect(monthLength(1405, 1)).toBe(31); expect(monthLength(1405, 7)).toBe(30);
    expect(monthLength(1403, 12)).toBe(30); expect(monthLength(1404, 12)).toBe(29);
    expect(jalaliToYmd(1404, 12, 30)).toBe(jalaliToYmd(1404, 12, 29));
  });
});
