import assert from "node:assert/strict";
import test from "node:test";
import {
  automaticRate,
  convertMinor,
  movementExceeds,
} from "../../../packages/core/domain/exchange-rate.js";
import { fxPolicy, publicationFresh } from "../src/exchange-rates.js";

test("uses exact rate arithmetic and rounds positive currency halves up", () => {
  assert.equal(automaticRate("26.3806", "51.63"), "40.00090378");
  assert.equal(automaticRate("30", "51.63"), "45.48900000");
  assert.equal(convertMinor(3, "0.50000000"), 2);
  assert.equal(convertMinor(1, "2.00000000", "ZWG"), 1);
  assert.equal(convertMinor(100, "40.00090378"), 4000);
  assert.throws(() => convertMinor(100, "0"));
  assert.throws(() => convertMinor(Number.MAX_SAFE_INTEGER, "100"));
  assert.equal(movementExceeds("30", "24", "20"), false);
  assert.equal(movementExceeds("30", "23.9999", "20"), true);
});

test("publication freshness uses Harare dates, weekends and gazetted holidays", () => {
  const fresh = (date, now, days = 0, holidays) =>
    publicationFresh(date, days, new Date(now), holidays);
  assert.equal(fresh("2026-11-27", "2026-11-29T21:59:59Z"), true);
  assert.equal(fresh("2026-11-27", "2026-11-29T22:00:00Z"), false);
  assert.equal(fresh("2026-11-27", "2026-11-29T22:00:00Z", 1), true);
  assert.equal(fresh("2026-11-27", "2026-12-01T00:00:00Z", 1), false);
  assert.equal(fresh("2026-12-21", "2026-12-22T12:00:00Z"), true);
  assert.equal(
    fresh("2027-02-19", "2027-02-22T00:00:00Z", 0, ["2027-02-22"]),
    true,
  );
});

test("strict policy rejects supplied effective rates and malformed manual inputs", () => {
  const manual = {
    mode: "manual",
    expectedRevision: "0",
    manualRate: "40",
    overrideReason: "Approved pilot",
    premiumPercent: "51.63",
    freshnessDays: 1,
    anomalyPercent: "20",
  };
  assert.equal(fxPolicy.safeParse(manual).success, true);
  assert.equal(
    fxPolicy.safeParse({ ...manual, effectiveRate: "40" }).success,
    false,
  );
  for (const manualRate of [
    "0",
    "-1",
    "1e3",
    "NaN",
    "10000000",
    "1.000000001",
  ]) {
    assert.equal(fxPolicy.safeParse({ ...manual, manualRate }).success, false);
  }
});
