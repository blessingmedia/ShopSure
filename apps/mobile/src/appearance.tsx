import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Appearance, Platform } from "react-native";
import { readCurrencyPreference as readPreference, writeCurrencyPreference as writePreference } from "./currency-preference";

type Theme = "light" | "dark";
type Preference = {
  mode: Theme;
  pending: boolean;
  error: string;
  choose: (mode: Theme) => Promise<void>;
};

const preferenceKey = "shopsure.app-appearance";
const defaultPreference: Preference = { mode: "light", pending: false, error: "", choose: async () => {} };
const AppearanceContext = createContext(defaultPreference);

export function AppAppearance({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Theme>(()=>Appearance?.getColorScheme?.()==="dark"?"dark":"light");
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    void readPreference(preferenceKey)
      .then((saved) => { if (active && (saved === "dark" || saved==="light")) setMode(saved); })
      .catch(() => { if (active) setError("Couldn’t load your appearance setting."); })
      .finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") Appearance?.setColorScheme?.(mode);
  }, [mode]);

  async function choose(next: Theme) {
    if (pending || saving.current || (next === mode && !error)) return;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      await writePreference(preferenceKey, next);
      setMode(next);
    } catch {
      setError("Couldn’t save your appearance setting. Try again.");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return <AppearanceContext.Provider value={{ mode, pending, error, choose }}>{children}</AppearanceContext.Provider>;
}

export function useAppAppearance() {
  return useContext(AppearanceContext);
}
