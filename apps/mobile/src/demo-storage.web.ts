// Browser-only transient storage. Never access device or production data.
const values = new Map<string, string>();
function assertLab() {
  if (!__DEV__ || process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB !== "1" ||
      process.env.EXPO_PUBLIC_API_URL) {
    throw new Error("Browser demo storage is available only in Screen Lab.");
  }
}
export default {
  async getItem(key: string) {
    assertLab();
    return values.get(key) ?? null;
  },
  async setItem(key: string, value: string) {
    assertLab();
    values.set(key, value);
  },
};
