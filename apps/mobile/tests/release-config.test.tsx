const configureApp = require("../app.config.js");
const config = { scheme: "shopsure", android: { package: "com.shopsure.demo" } };

afterEach(() => jest.restoreAllMocks());

it.each(["EXPO_PUBLIC_SHOPSURE_GOOGLE_QA", "EXPO_PUBLIC_SHOPSURE_GOOGLE_LIVE"])(
  "rejects a store build with %s enabled",
  (flag) => {
    jest.replaceProperty(process, "env", {
      SHOPSURE_STORE_BUILD: "1",
      EXPO_PUBLIC_API_URL: "https://api.shopsure.co.zw",
      [flag]: "1",
    });

    expect(() => configureApp({ config })).toThrow("disable Google sign-in");
  },
);

it("preserves the store callback and uses the explicit package and version", () => {
  jest.replaceProperty(process, "env", {
    EAS_BUILD_PROFILE: "production",
    EXPO_PUBLIC_API_URL: "https://api.shopsure.co.zw",
    SHOPSURE_PLAY_PACKAGE: "com.examplemarket.store",
    SHOPSURE_PLAY_VERSION_CODE: "123",
  });

  expect(configureApp({ config })).toEqual({
    scheme: "shopsure",
    android: { package: "com.examplemarket.store", versionCode: 123 },
  });
});
