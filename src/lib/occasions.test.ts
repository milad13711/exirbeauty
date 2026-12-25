import { describe, expect, it } from "vitest";
import { formatOccasion, parseOccasion } from "./occasions";

describe("customer occasions", () => {
  it("reads back what it writes", () => {
    const o = { title: "سالگرد ازدواج", jm: 2, jd: 22 };
    expect(formatOccasion(o)).toBe("سالگرد ازدواج: ۲۲ اردیبهشت");
    expect(parseOccasion(formatOccasion(o))).toEqual(o);
  });
  it("keeps older free text as a title without a date", () => {
    expect(parseOccasion("تولد")).toEqual({ title: "تولد", jm: 0, jd: 0 });
  });
});
