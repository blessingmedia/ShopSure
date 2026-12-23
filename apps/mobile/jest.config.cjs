module.exports = {
  preset: "jest-expo",
  transformIgnorePatterns: require("jest-expo/jest-preset").transformIgnorePatterns.map(
    pattern => pattern.replace("(.pnpm|", "(@shopify/flash-list|.pnpm|"),
  ),
  setupFilesAfterEnv: ["react-native-gesture-handler/jestSetup.js"],
  testTimeout: 60000,
  testMatch: ["**/tests/**/*.test.tsx"],
  moduleNameMapper: {
    "^@shopsure/core/(.*)$": "<rootDir>/../../packages/core/$1",
  },
};
