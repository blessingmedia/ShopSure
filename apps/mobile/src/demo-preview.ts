// The preview uses its own app data and never runs inside the connected build.
export const offlinePreview =
  !process.env.EXPO_PUBLIC_API_URL &&
  process.env.EXPO_PUBLIC_SHOPSURE_DEMO === "1";

export const demoToolsEnabled =
  !process.env.EXPO_PUBLIC_API_URL && (__DEV__ || offlinePreview);
