import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "./live-api";
import { validDisplayRate, type DisplayRate } from "./display-money";

// Client revalidation interval, not the official source freshness policy.
const revalidateMs = 60_000;
export function parseExchangeRate(value: unknown, now = Date.now()): DisplayRate | null {
  if (!value || typeof value !== "object") throw Error("Invalid exchange rate");
  const r = value as Record<string, unknown>;
  if (r.baseCurrency !== "USD" || r.displayCurrency !== "ZWG" ||
      (typeof r.availability !== "string" || !["available", "stale", "unavailable"].includes(r.availability)) ||
      typeof r.sourceFresh !== "boolean" || typeof r.paymentAvailable !== "boolean")
    throw Error("Invalid exchange rate");
  if (r.availability === "unavailable") return null;
  if (typeof r.effectiveRate !== "string" || !/^(?:0|[1-9]\d{0,6})\.\d{8}$/.test(r.effectiveRate) ||
      typeof r.rateVersion !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.rateVersion) ||
      typeof r.effectiveAt !== "string" || !Number.isFinite(Date.parse(r.effectiveAt)))
    throw Error("Invalid exchange rate");
  const fresh = r.availability === "available" && r.sourceFresh;
  const result: DisplayRate = {
    version: r.rateVersion, zwgPerUsd: r.effectiveRate,
    expiresAt: now + revalidateMs, allowStaleDisplay: true,
    quoteAvailable: fresh, paymentAvailable: r.paymentAvailable && fresh,
  };
  if (!validDisplayRate(result)) throw Error("Invalid exchange rate");
  return result;
}
export async function readExchangeRate(): Promise<DisplayRate | null> {
  let value: unknown;
  try { value = await liveRequest<unknown>("/api/exchange-rate"); }
  catch (error) {
    if (error instanceof ApiFailure && [401, 403, 404, 410, 501].includes(error.status)) return null;
    throw error;
  }
  // Malformed/unsupported contract is not a license to keep displaying a rate.
  try { return parseExchangeRate(value); } catch { return null; }
}
