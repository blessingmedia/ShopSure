import { parseExchangeRate } from "../src/exchange-rate-api";
jest.mock("../src/live-api", () => ({ liveRequest: jest.fn() }));
const body = { baseCurrency: "USD", displayCurrency: "ZWG", effectiveRate: "45.48900000",
  rateVersion: "00000000-0000-4000-8000-000000000045", effectiveAt: "2026-11-27T10:00:00.000Z",
  availability: "available", sourceFresh: true, paymentAvailable: false };
test("validates actual wire fields and separates quote from payment", () => {
  expect(parseExchangeRate(body, 1000)).toMatchObject({ zwgPerUsd: "45.48900000", expiresAt: 61000, quoteAvailable: true, paymentAvailable: false });
  expect(parseExchangeRate({...body, availability:"stale", sourceFresh:false})).toMatchObject({quoteAvailable:false, allowStaleDisplay:true});
  expect(parseExchangeRate({...body, availability:"unavailable", effectiveRate:null, rateVersion:null, effectiveAt:null})).toBeNull();
  for (const patch of [{effectiveRate:45.489}, {effectiveRate:"0.00000000"}, {rateVersion:"bad"}, {effectiveAt:"bad"}, {displayCurrency:"ZIG"}]) {
    expect(() => parseExchangeRate({...body,...patch})).toThrow();
  }
});
