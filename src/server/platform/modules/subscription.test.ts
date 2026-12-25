import { describe, expect, it } from "vitest";
import { isLapsed } from "./subscription";

const past = new Date(Date.now() - 1000), future = new Date(Date.now() + 60_000);

describe("isLapsed", () => {
  it("is true once an active or trial period has ended", () => {
    expect(isLapsed({ status: "ACTIVE", expiresAt: past })).toBe(true);
    expect(isLapsed({ status: "TRIAL", expiresAt: past })).toBe(true);
    expect(isLapsed({ status: "EXPIRED", expiresAt: null })).toBe(true);
  });

  it("is false while running, without an end date, when canceled or missing", () => {
    expect(isLapsed({ status: "ACTIVE", expiresAt: future })).toBe(false);
    expect(isLapsed({ status: "ACTIVE", expiresAt: null })).toBe(false);
    expect(isLapsed({ status: "CANCELED", expiresAt: past })).toBe(false);
    expect(isLapsed(null)).toBe(false);
  });
});
