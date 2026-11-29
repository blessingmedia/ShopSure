import React, { useCallback, useRef } from "react";
import { View } from "react-native";
import { CurrencyProvider, useDisplayCurrency } from "../src/display-currency";
import type { DisplayRate } from "../src/display-money";
import { Button, Label } from "../src/ui";

type Scenario = "automatic" | "updated" | "manual" | "stale" | "failure" | "unavailable" | "quote-unavailable";
const scenarios: { key: Scenario; label: string }[] = [
  { key: "automatic", label: "Automatic 40" },
  { key: "updated", label: "Updated 45.489" },
  { key: "manual", label: "Manual 50" },
  { key: "stale", label: "Stale rate" },
  { key: "failure", label: "Source failure" },
  { key: "unavailable", label: "No display rate" },
  { key: "quote-unavailable", label: "ZiG quotation unavailable" },
];
const key = "shopsure-currency-lab-scenario";
function initialScenario(): Scenario {
  try {
    const value = globalThis.localStorage.getItem(key);
    return scenarios.find(item => item.key === value)?.key ?? "automatic";
  } catch { return "automatic"; }
}
function snapshot(scenario: Scenario): DisplayRate | null {
  if (scenario === "failure") throw Error("Fixture source failure");
  if (scenario === "unavailable") return null;
  const rate = scenario === "updated" ? "45.489" : scenario === "manual" ? "50" : "40";
  return {
    version: "lab-" + scenario,
    zwgPerUsd: rate,
    expiresAt: Date.now() + (scenario === "stale" ? -1000 : 60000),
    allowStaleDisplay: true,
    quoteAvailable: scenario !== "stale" && scenario !== "quote-unavailable",
    paymentAvailable: false,
  };
}
function Controls({ change }: { change: (scenario: Scenario) => void }) {
  const { refresh, rate } = useDisplayCurrency();
  return <View style={{ gap: 8 }}>
    <Label strong>Screen Lab · simulated rates only</Label>
    <Label meta>{rate ? "Fixture version: " + rate.version : "No fixture rate"}</Label>
    {scenarios.map(item => <Button key={item.key} title={item.label} variant="outline"
      onPress={() => { change(item.key); void refresh(true); }} />)}
    <Label meta>Fixture display rates only. Signed quotes require the API.</Label>
  </View>;
}
export default function CurrencyLab({ children }: { children: React.ReactNode }) {
  const scenario = useRef<Scenario>(initialScenario());
  const readRate = useCallback(async () => snapshot(scenario.current), []);
  const change = useCallback((next: Scenario) => {
    scenario.current = next;
    try { globalThis.localStorage.setItem(key, next); } catch {}
  }, []);
  return <CurrencyProvider readRate={readRate} preferenceKey="shopsure-currency-lab-preference"
    labControls={<Controls change={change} />}>{children}</CurrencyProvider>;
}
