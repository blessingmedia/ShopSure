// Internal presentation model, NOT a server response schema or pricing policy.
export type DisplayCurrency = "USD" | "ZWG";
export type DisplayRate = Readonly<{
  version: string;
  zwgPerUsd: string;
  expiresAt: number;
  // A source may allow the last confirmed display rate to survive a failed refresh.
  allowStaleDisplay: boolean;
}>;
export const usdMoney = (minor: number) => `US$${(minor / 100).toFixed(2)}`;

export function validDisplayRate(rate: DisplayRate | null): rate is DisplayRate {
  return !!rate && typeof rate.version === "string" && !!rate.version &&
    typeof rate.zwgPerUsd === "string" && /^\d{1,9}(\.\d{1,9})?$/.test(rate.zwgPerUsd) &&
    Number(rate.zwgPerUsd) > 0 && Number.isFinite(rate.expiresAt) &&
    typeof rate.allowStaleDisplay === "boolean";
}

// Display estimates only. Integer arithmetic prevents floating-point rounding
// drift; this is never used to compute a quote, order, settlement or mutation.
export function displayMoney(minor: number, currency: DisplayCurrency, rate: DisplayRate | null) {
  if (currency !== "ZWG" || !validDisplayRate(rate) || !Number.isSafeInteger(minor) || minor < 0)
    return usdMoney(minor);
  const [whole, fractional = ""] = rate.zwgPerUsd.split(".");
  const scale = BigInt("1" + "0".repeat(fractional.length));
  const numerator = BigInt(minor) * BigInt(whole + fractional);
  const rounded = (numerator * BigInt(2) + scale) / (scale * BigInt(2));
  return "≈ ZiG " + (rounded / BigInt(100)).toString() + "." + (rounded % BigInt(100)).toString().padStart(2, "0");
}
