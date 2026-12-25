import { afterEach, describe, expect, it, vi } from "vitest";
import { vatPercent, withVat } from "./vat";

afterEach(() => vi.unstubAllEnvs());

describe("VAT", () => {
  it("adds 10% by default", () => {
    vi.stubEnv("VAT_PERCENT", "");
    expect(withVat(1_470_000)).toEqual({ net: 1_470_000, vat: 147_000, total: 1_617_000 });
  });
  it("follows VAT_PERCENT, including zero", () => {
    vi.stubEnv("VAT_PERCENT", "12");
    expect(withVat(2_970_000).total).toBe(3_326_400);
    vi.stubEnv("VAT_PERCENT", "0");
    expect(withVat(500).total).toBe(500);
  });
  it("falls back to 10 on a nonsense value", () => {
    vi.stubEnv("VAT_PERCENT", "abc");
    expect(vatPercent()).toBe(10);
  });
});
