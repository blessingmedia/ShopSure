export async function readCurrencyPreference(key: string) {
  return globalThis.localStorage.getItem(key);
}
export async function writeCurrencyPreference(key: string, value: string) {
  globalThis.localStorage.setItem(key, value);
}
