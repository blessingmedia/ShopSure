module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_SHOPSURE_DEMO !== "1" || process.env.EXPO_PUBLIC_API_URL) {
    return config;
  }

  return {
    ...config,
    name: "ShopSure Preview",
    scheme: "shopsure-preview",
    android: { ...config.android, package: "com.shopsure.uipreview" },
  };
};
