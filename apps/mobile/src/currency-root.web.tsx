import React from "react";
import { CurrencyProvider } from "./display-currency";
export function CurrencyRoot({ children }: { children: React.ReactNode }) {
  if (__DEV__ && process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1" &&
      process.env.EXPO_PUBLIC_SHOPSURE_CURRENCY_LAB === "1" &&
      (!process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_API_URL === "http://127.0.0.1:8082")) {
    const CurrencyLab = require("../dev/currency-lab").default;
    return <CurrencyLab>{children}</CurrencyLab>;
  }
  return <CurrencyProvider>{children}</CurrencyProvider>;
}
