import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { readCurrencyPreference, writeCurrencyPreference } from "./currency-preference";
import { displayLines, displayMoney, usdMoney, validDisplayRate, type DisplayCurrency, type DisplayRate } from "./display-money";

// One shared provider for the published API and explicitly isolated fixtures.
type RateReader = () => Promise<DisplayRate | null>;
type CurrencyState = {
  currency: DisplayCurrency;
  preference: DisplayCurrency;
  money: (minor: number) => string;
  moneyLines: (lines: readonly { unit_minor: number; quantity: number }[]) => string;
  quoteAvailable: boolean;
  paymentAvailable: boolean;
  rate: DisplayRate | null;
  available: boolean;
  stale: boolean;
  loading: boolean;
  error: string;
  select: (code: DisplayCurrency) => Promise<void>;
  refresh: (force?: boolean) => Promise<void>;
  labControls?: React.ReactNode;
};
const defaults: CurrencyState = {
  currency: "USD", preference: "USD", money: usdMoney, rate: null,
  moneyLines: lines => displayLines(lines, "USD", null), quoteAvailable: false, paymentAvailable: false,
  available: false, stale: false, loading: false, error: "",
  select: async (code) => { if (code !== "USD") throw Error("ZiG pricing is not available yet."); },
  refresh: async () => {},
};
const Context = createContext<CurrencyState>(defaults);
export const useDisplayCurrency = () => useContext(Context);

export function CurrencyProvider({ children, readRate, preferenceKey = "shopsure-display-currency-v1", labControls }:
  { children: React.ReactNode; readRate?: RateReader; preferenceKey?: string; labControls?: React.ReactNode }) {
  const [preference, setPreference] = useState<DisplayCurrency>("USD");
  const [rate, setRate] = useState<DisplayRate | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<DisplayRate | null>(null);
  const pending = useRef<Promise<void> | null>(null);
  const needsRefresh = useRef(false);
  const checkedUntil = useRef(0);
  const selected = useRef(false);
  const selectionPending = useRef(false);

  useEffect(() => {
    let active = true;
    void readCurrencyPreference(preferenceKey).then(value => {
      if (active && !selected.current && value === "ZWG") setPreference("ZWG");
    }).catch(() => {});
    return () => { active = false; };
  }, [preferenceKey]);

  const refresh = useCallback((force = false): Promise<void> => {
    if (!readRate) return Promise.resolve();
    if (pending.current) return pending.current;
    if (!force && !needsRefresh.current && checkedUntil.current > Date.now()) return Promise.resolve();
    setLoading(true);
    setError("");
    const work = Promise.resolve().then(readRate).then(next => {
      if (next !== null && !validDisplayRate(next)) throw Error("Invalid display rate");
      needsRefresh.current = false;
      checkedUntil.current = next?.expiresAt ?? Date.now() + 60_000;
      current.current = next;
      setRate(next);
      setStale(!!next && (next.quoteAvailable === false || next.expiresAt <= Date.now()));
    }).catch(() => {
      needsRefresh.current = true;
      checkedUntil.current = 0;
      const retained = current.current?.allowStaleDisplay ? current.current : null;
      current.current = retained;
      setRate(retained);
      setStale(!!retained);
      setError("Currency information could not be refreshed.");
    }).finally(() => { pending.current = null; setLoading(false); });
    pending.current = work;
    return work;
  }, [readRate]);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  useEffect(() => {
    if (!rate) return;
    const delay = rate.expiresAt - Date.now();
    if (delay <= 0) { setStale(true); return; }
    const timer = setTimeout(() => { setStale(true); void refresh(); }, Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [rate, refresh]);

  const available = !!rate && (!stale || rate.allowStaleDisplay);
  const currency = preference === "ZWG" && available ? "ZWG" : "USD";
  async function select(code: DisplayCurrency) {
    if (selectionPending.current) return;
    if (code === "ZWG" && !available) throw Error("ZiG pricing is not available yet.");
    selectionPending.current = true;
    selected.current = true;
    try {
      await writeCurrencyPreference(preferenceKey, code);
      setPreference(code);
    } catch { throw Error("Your currency preference could not be saved. Try again."); }
    finally { selectionPending.current = false; }
  }
  return <Context.Provider value={{
    currency, preference, money: minor => displayMoney(minor, currency, rate), rate,
    moneyLines: lines => displayLines(lines, currency, rate),
    quoteAvailable: !!rate?.quoteAvailable && !stale && !loading,
    paymentAvailable: !!rate?.paymentAvailable && !stale && !loading,
    available, stale, loading, error, select, refresh, labControls,
  }}>{children}</Context.Provider>;
}
