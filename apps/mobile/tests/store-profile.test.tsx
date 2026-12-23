const configure = require("../app.config.js");
const config = {
  scheme: "shopsure",
  android: { package: "com.shopsure.demo" },
};
const original = process.env;
beforeEach(() => {
  process.env = {
    SHOPSURE_STORE_BUILD: "1",
    SHOPSURE_PLAY_PACKAGE: "org.vendor.store",
    SHOPSURE_PLAY_VERSION_CODE: "22",
    EXPO_PUBLIC_API_URL: "https://shop.vendor.org",
  };
});
afterEach(() => {
  process.env = original;
});
it("leaves the signed QA workflow alone", () => {
  delete process.env.SHOPSURE_STORE_BUILD;
  expect(configure({ config })).toBe(config);
});
it("requires a configured Play identity, version, live callback and HTTPS origin", () => {
  expect(configure({ config }).android).toEqual({
    package: "org.vendor.store",
    versionCode: 22,
  });
  expect(() =>
    configure({ config: { ...config, scheme: "shopsure-pilotci" } }),
  ).toThrow();
  for (const [key, bad] of [
    ["SHOPSURE_PLAY_PACKAGE", "com.shopsure.demo"],
    ["SHOPSURE_PLAY_VERSION_CODE", "0"],
    ["EXPO_PUBLIC_API_URL", "https://shopsure-qa-api.vendor.org"],
    ["EXPO_PUBLIC_API_URL", ""],
    ["EXPO_PUBLIC_API_URL", "http://localhost"],
  ]) {
    const saved = process.env[key];
    process.env[key] = bad;
    expect(() => configure({ config })).toThrow();
    process.env[key] = saved;
  }
});
