import React from "react";
import { CurrencyProvider } from "./display-currency";
import { apiOrigin } from "./live-api";
import { readExchangeRate } from "./exchange-rate-api";
export function CurrencyRoot({ children }: { children: React.ReactNode }) {
  if (__DEV__ && process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1" &&
      process.env.EXPO_PUBLIC_SHOPSURE_CURRENCY_LAB === "1" &&
      !apiOrigin) {
    const CurrencyLab = require("../dev/currency-lab").default;
    return <CurrencyLab>{children}</CurrencyLab>;
  }
  return <CurrencyProvider readRate={apiOrigin ? readExchangeRate : undefined}>{children}</CurrencyProvider>;
}
