import Storage from "expo-sqlite/kv-store";
export const readCurrencyPreference = (key: string) => Storage.getItem(key);
export const writeCurrencyPreference = (key: string, value: string) => Storage.setItem(key, value);
