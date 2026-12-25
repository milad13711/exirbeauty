import { describe, expect, it } from "vitest";
import { nameClose, normalizePhone, phoneClose } from "./similar";

describe("duplicate customer detection", () => {
  it("reads every usual spelling of one phone number", () => {
    for (const p of ["09121234567", "۰۹۱۲ ۱۲۳ ۴۵۶۷", "+989121234567", "00989121234567", "989121234567", "9121234567"]) expect(normalizePhone(p), p).toBe("09121234567");
  });
  it("sees through Persian typing variants and small typos", () => {
    expect(nameClose("مریم کاظمی", "مريم كاظمي")).toBe(true);
    expect(nameClose("مریم کاظمی", "مریم کاضمی")).toBe(true);
    expect(nameClose("آرزو احمدی", "ارزو  احمدي")).toBe(true);
    expect(nameClose("مریم کاظمی", "مریم کاظیم")).toBe(true);
  });
  it("keeps different people apart", () => {
    expect(nameClose("مریم کاظمی", "زهرا کاظمی")).toBe(false);
    expect(nameClose("سارا", "ندا")).toBe(false);
  });
  it("flags a phone that is one digit off", () => {
    expect(phoneClose("09121234567", "09121234568")).toBe(true);
    expect(phoneClose("09121234567", "09121234576")).toBe(true);
    expect(phoneClose("09121234567", "09121234567")).toBe(false);
    expect(phoneClose("09121234567", "09351234567")).toBe(false);
  });
});
