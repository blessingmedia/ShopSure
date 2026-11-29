import { convertMinor } from "@shopsure/core/domain/exchange-rate.js";
export type DisplayCurrency = "USD" | "ZWG";
export type DisplayRate = Readonly<{
  version: string;
  zwgPerUsd: string;
  expiresAt: number;
  allowStaleDisplay: boolean;
  quoteAvailable?: boolean;
  paymentAvailable?: boolean;
}>;
export function recordedMoney(
  minor: number,
  currency: DisplayCurrency = "USD",
) {
  const prefix = currency === "ZWG" ? "ZiG " : "US$";
  if (!Number.isSafeInteger(minor)) return prefix + "—";
  const amount = String(Math.abs(minor)).padStart(3, "0");
  return (
    prefix +
    (minor < 0 ? "-" : "") +
    amount.slice(0, -2) +
    "." +
    amount.slice(-2)
  );
}
export const usdMoney = (minor: number) => recordedMoney(minor);
export function validDisplayRate(
  rate: DisplayRate | null,
): rate is DisplayRate {
  if (
    !rate ||
    typeof rate.version !== "string" ||
    !rate.version ||
    typeof rate.zwgPerUsd !== "string" ||
    !Number.isFinite(rate.expiresAt) ||
    typeof rate.allowStaleDisplay !== "boolean"
  )
    return false;
  try {
    convertMinor(0, rate.zwgPerUsd);
    return true;
  } catch {
    return false;
  }
}
// Round each canonical unit once, then sum lines, as the signed quote does.
export function displayLines(
  lines: readonly { unit_minor: number; quantity: number }[],
  currency: DisplayCurrency,
  rate: DisplayRate | null,
) {
  const usd = lines.reduce(
    (sum, line) => sum + line.unit_minor * line.quantity,
    0,
  );
  if (currency !== "ZWG" || !validDisplayRate(rate)) return usdMoney(usd);
  try {
    const converted = lines.reduce((sum, line) => {
      if (!Number.isSafeInteger(line.quantity) || line.quantity < 0)
        throw new RangeError();
      const total =
        sum + convertMinor(line.unit_minor, rate.zwgPerUsd) * line.quantity;
      if (!Number.isSafeInteger(total)) throw new RangeError();
      return total;
    }, 0);
    return "≈ " + recordedMoney(converted, "ZWG");
  } catch {
    return usdMoney(usd);
  }
}
export function displayMoney(
  minor: number,
  currency: DisplayCurrency,
  rate: DisplayRate | null,
) {
  return displayLines([{ unit_minor: minor, quantity: 1 }], currency, rate);
}
