import { describe, expect, it } from "vitest";
import { jalaliToYmd } from "@/lib/jalali";
import { birthdayOn, fallsOn } from "./dates";

describe("yearly days", () => {
  it("repeats by Jalali month and day, not Gregorian", () => {
    const birth = jalaliToYmd(1370, 7, 15);
    expect(birthdayOn(birth, jalaliToYmd(1405, 7, 15))).toBe(true);
    expect(birthdayOn(birth, jalaliToYmd(1405, 7, 16))).toBe(false);
  });
  it("keeps 30 Esfand on the 29th when the year is not leap", () => {
    expect(fallsOn(12, 30, jalaliToYmd(1404, 12, 29))).toBe(true);
    expect(fallsOn(12, 30, jalaliToYmd(1403, 12, 29))).toBe(false); // 1403 is leap
  });
});
