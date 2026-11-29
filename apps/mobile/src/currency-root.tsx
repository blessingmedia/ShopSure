import React from "react";
import { CurrencyProvider } from "./display-currency";
export function CurrencyRoot({ children }: { children: React.ReactNode }) {
  return <CurrencyProvider>{children}</CurrencyProvider>;
}
