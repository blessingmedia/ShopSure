const rateScale = 100000000n;

function scaled(value, digits) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(digits, "0"));
}

// Official mid is at most four decimals, and premium has two decimal places.
export function automaticRate(mid, premium) {
  const units = scaled(mid, 4) * (10000n + scaled(premium, 2));
  return (
    String(units / rateScale) + "." + String(units % rateScale).padStart(8, "0")
  );
}

export function convertMinor(amount, rate, from = "USD") {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    !/^(?:0|[1-9]\d{0,6})(?:\.\d{1,8})?$/.test(rate)
  ) {
    throw new RangeError("Invalid conversion amount or rate");
  }
  const units = scaled(rate, 8);
  if (!units || !["USD", "ZWG"].includes(from))
    throw new RangeError("Invalid conversion rate or currency");
  const [numerator, denominator] =
    from === "USD" ? [units, rateScale] : [rateScale, units];
  const rounded =
    (BigInt(amount) * numerator * 2n + denominator) / (2n * denominator);
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Converted amount is too large");
  return Number(rounded);
}

export function movementExceeds(previous, next, percent) {
  const old = scaled(previous, 4);
  const change = scaled(next, 4) - old;
  return (change < 0n ? -change : change) * 10000n > old * scaled(percent, 2);
}
