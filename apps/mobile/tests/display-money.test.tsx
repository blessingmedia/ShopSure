import { displayLines, displayMoney, recordedMoney, validDisplayRate, type DisplayRate } from "../src/display-money";
const rate = (zwgPerUsd: string): DisplayRate => ({ version: "fixture", zwgPerUsd, expiresAt: 2000, allowStaleDisplay: true });
test("display conversion is decimal, rounded to minor units, and never changes USD", () => {
  expect(displayMoney(725, "ZWG", rate("40"))).toBe("ZiG 290.00");
  expect(displayMoney(725, "ZWG", rate("45.489"))).toBe("ZiG 329.80");
  expect(displayMoney(725, "ZWG", rate("50"))).toBe("ZiG 362.50");
  expect(displayMoney(1, "ZWG", rate("0.5"))).toBe("ZiG 0.01");
  expect(displayMoney(725, "USD", rate("50"))).toBe("US$7.25");
});
test("invalid rates cannot cause speculative conversion", () => {
  for (const value of ["0", "-1", "NaN", "1e8", "40.1234567891", ""]) {
    expect(validDisplayRate(rate(value))).toBe(false);
    expect(displayMoney(725, "ZWG", rate(value))).toBe("US$7.25");
  }
  expect(displayMoney(725, "ZWG", null)).toBe("US$7.25");
});

test("bag rounds unit first and history uses recorded currency", () => {
  expect(displayLines([{unit_minor: 1, quantity: 3}], "ZWG", rate("45.489"))).toBe("ZiG 1.35");
  expect(recordedMoney(12345, "ZWG")).toBe("ZiG 123.45");
  expect(recordedMoney(Number.MAX_SAFE_INTEGER - 1, "ZWG")).toBe(
    "ZiG 90071992547409.90",
  );
  expect(recordedMoney(Number.MAX_SAFE_INTEGER, "ZWG")).toBe("ZiG 90071992547409.91");
});
