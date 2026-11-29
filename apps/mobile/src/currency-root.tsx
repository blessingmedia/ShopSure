import React from "react";
import { CurrencyProvider } from "./display-currency";
import { apiOrigin } from "./live-api";
import { readExchangeRate } from "./exchange-rate-api";
export function CurrencyRoot({ children }: { children: React.ReactNode }) {
  return <CurrencyProvider readRate={apiOrigin ? readExchangeRate : undefined}>{children}</CurrencyProvider>;
}
