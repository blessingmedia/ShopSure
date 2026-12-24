// The normal QA and development workflows own their own app.json settings.
// A store build must explicitly select a registered package and live origin.
module.exports = ({ config }) => {
  const env = process.env;
  if (
    env.SHOPSURE_STORE_BUILD !== "1" &&
    env.EAS_BUILD_PROFILE !== "production"
  )
    return config;
  const api = env.EXPO_PUBLIC_API_URL;
  const reserved =
    /(^|[.-])(demo|pilotci|investor|qa|test|preview|sandbox|staging|localhost|invalid|example|uipreview)([.-]|$)/i;
  const url = new URL(api || "about:blank");
  if (
    !api ||
    api !== url.origin ||
    url.protocol !== "https:" ||
    !url.hostname.includes(".") ||
    reserved.test(url.hostname) ||
    !/[a-z]$/i.test(url.hostname) ||
    env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA === "1" ||
    env.EXPO_PUBLIC_SHOPSURE_GOOGLE_LIVE === "1"
  ) {
    throw Error(
      "Set EXPO_PUBLIC_API_URL to the approved HTTPS production origin and disable Google sign-in for this store release.",
    );
  }
  const name = env.SHOPSURE_PLAY_PACKAGE || "";
  const versionCode = Number(env.SHOPSURE_PLAY_VERSION_CODE);
  if (
    !/^[a-zA-Z]\w*(\.[a-zA-Z]\w*)+$/.test(name) ||
    reserved.test(name) ||
    !Number.isSafeInteger(versionCode) ||
    versionCode <= 0 ||
    versionCode > 2100000000
  ) {
    throw Error(
      "Set SHOPSURE_PLAY_PACKAGE and SHOPSURE_PLAY_VERSION_CODE from the approved Play application.",
    );
  }
  if (config.scheme !== "shopsure")
    throw Error("A store build requires the production callback scheme.");
  return {
    ...config,
    android: { ...config.android, package: name, versionCode },
  };
};
