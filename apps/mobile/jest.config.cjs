module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["react-native-gesture-handler/jestSetup.js"],
  testTimeout: 60000,
  testMatch: ["**/tests/**/*.test.tsx"],
  moduleNameMapper: {
    "^@shopsure/core/(.*)$": "<rootDir>/../../packages/core/$1",
  },
};
