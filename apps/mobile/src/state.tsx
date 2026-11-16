import React, { createContext, useContext, useEffect, useState } from "react";
import Storage from "expo-sqlite/kv-store";
import * as Crypto from "expo-crypto";
import { Platform, ToastAndroid, Alert } from "react-native";
import { createRepository } from "@shopsure/core/demo/repository.js";
import { nativeSeed } from "@shopsure/core/demo/native.js";

// The domain stores JSON records only; Hermes versions without structuredClone
// use this equivalent for these records (no Dates, Maps or platform objects).
if (typeof globalThis.structuredClone !== "function")
  globalThis.structuredClone = (value) => JSON.parse(JSON.stringify(value));
if (!globalThis.crypto)
  Object.defineProperty(globalThis, "crypto", { value: Crypto });
export type Profile = {
  id: string;
  role: string;
  name: string;
  sellerId?: string;
  centreId?: string;
};
export type Variant = {
  sku: string;
  size: string;
  color: string;
  stock: number;
  onHand?: number;
  reserved?: number;
  stockHold?: boolean;
};
export type Product = {
  id: string;
  name: string;
  image: string;
  gallery: string[];
  category: string;
  priceCents: number;
  originalCents?: number;
  description: string;
  sizes: string[];
  colors: { name: string; hex: string }[];
  variants: Variant[];
  sellerId: string;
  origin: string;
  status: string;
  [key: string]: any;
};
export type DemoState = {
  nativeVersion: number;
  catalog: Product[];
  session: Profile | null;
  onboarded: boolean;
  accounts: any[];
  baskets: Record<string, any[]>;
  wishlists: Record<string, string[]>;
  [key: string]: any;
};
// Real clocks enforce credential expiration and timestamp persisted custody events.
export const context = () => ({
  now: Date.now(),
  online: true,
  id: (prefix: string) => `${prefix}-${Crypto.randomUUID()}`,
});
export const repository = createRepository(Storage, nativeSeed);
type Store = {
  state: DemoState | null;
  error: string;
  busy: boolean;
  reload: () => Promise<void>;
  mutate: (
    fn: (s: DemoState) => DemoState | Promise<DemoState>,
  ) => Promise<DemoState>;
};
const StoreContext = createContext<Store | null>(null);
export const useOptionalDemo = () => useContext(StoreContext);
export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(0);
  const reload = async () => {
    try {
      setError("");
      setState(await repository.load());
    } catch (e) {
      setError(String((e as Error).message));
    }
  };
  useEffect(() => {
    const unsubscribe = repository.subscribe((next: DemoState) =>
      setState(next),
    );
    void reload();
    return () => {
      unsubscribe();
    };
  }, []);
  const mutate = async (
    fn: (s: DemoState) => DemoState | Promise<DemoState>,
  ) => {
    setPending((n) => n + 1);
    try {
      const next = await repository.commit(fn);
      setError("");
      return next;
    } catch (e) {
      const message =
        (e as Error).message ||
        "The operation could not be saved. Please retry.";
      if (Platform.OS === "android")
        ToastAndroid.show(message, ToastAndroid.LONG);
      else Alert.alert("Action not completed", message);
      throw e;
    } finally {
      setPending((n) => n - 1);
    }
  };
  return (
    <StoreContext.Provider
      value={{ state, error, busy: pending > 0, reload, mutate }}
    >
      {children}
    </StoreContext.Provider>
  );
}
export function useDemo() {
  const value = useContext(StoreContext);
  if (!value) throw Error("DemoProvider is missing.");
  return value;
}
