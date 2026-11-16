module.exports = {
  preset: "jest-expo",
  testTimeout: 60000,
  testMatch: ["**/tests/**/*.test.tsx"],
  moduleNameMapper: {
    "^@shopsure/core/(.*)$": "<rootDir>/../../packages/core/$1",
  },
};
