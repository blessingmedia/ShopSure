// Existing native currency picker is retained for keyboard/mobile continuity.
import {useCatalog} from '../studio/CatalogProvider';
import {configuration} from '../control/domain';
import React, { createContext, useContext, useState } from "react";
import { displayCurrencies, formatCurrency } from "../domain/currency";
import { readDemo, writeDemo } from "../domain/commerce";
const Context = createContext({ currency: "USD", setCurrency: () => {} });
export function CurrencyProvider({ children }) {
  const platformCurrency=configuration(useCatalog().smartState).currency;
  const [chosen, setCode] = useState(() => {
    const code = readDemo("display-currency", null);
    return displayCurrencies[code] ? code : null;
  });
  const currency=chosen||platformCurrency;
  const setCurrency = (code) => {
    if (displayCurrencies[code]) {
      setCode(code);
      writeDemo("display-currency", code);
    }
  };
  return (
    <Context.Provider value={{ currency, setCurrency }}>
      {children}
    </Context.Provider>
  );
}
export function useMoney() {
  const { currency, setCurrency } = useContext(Context);
  return {
    currency,
    setCurrency,
    cents: (value) => formatCurrency(value, currency),
    money: (value) => formatCurrency(Math.round(value * 100), currency),
  };
}
export function CurrencySwitch() {
  const { currency, setCurrency } = useMoney();
  return (
    <label className="currency-switch">
      <span className="sr-only">Display currency</span>
      <select
        aria-label="Display currency"
        value={currency}
        onChange={(e) => setCurrency(e.target.value)}
        title="Display currency; illustrative conversions only"
      >
        {Object.entries(displayCurrencies).map(([id, c]) => (
          <option value={id} key={id}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function CurrencyNotice() {
  const { currency } = useMoney();
  return currency === "USD" ? null : (
    <p className="currency-note">
      Illustrative conversion: 1 USD = {displayCurrencies[currency].multiplier}{" "}
      {displayCurrencies[currency].label}. No live rate. Demo orders recorded in
      USD.
    </p>
  );
}
