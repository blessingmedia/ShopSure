export const displayCurrencies = {
  USD: { label: "USD", prefix: "$", multiplier: 1 },
  ZWG: { label: "ZiG", prefix: "ZiG ", multiplier: 30 },
  ZAR: { label: "ZAR", prefix: "R ", multiplier: 18 },
};
// Deliberately illustrative fixtures, NOT live or approved FX/settlement rates.
export function formatCurrency(usdCents, code = "USD") {
  const c = displayCurrencies[code] || displayCurrencies.USD;
  return (
    c.prefix +
    (Math.round(usdCents * c.multiplier) / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: false,
    })
  );
}
