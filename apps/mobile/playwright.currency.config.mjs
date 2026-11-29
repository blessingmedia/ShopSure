import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig({
  testDir: "./dev/currency-tests",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  outputDir: "./test-results-currency",
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:8082", browserName: "chromium",
    isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    actionTimeout: 10000, navigationTimeout: 30000,
    trace: "retain-on-failure", screenshot: "only-on-failure",
  },
  projects: [320, 360, 393, 412].flatMap(width => ["light", "dark"].map(colorScheme => ({
    name: width + "-" + colorScheme, use: { colorScheme, viewport: { width, height: 844 } },
  }))),
  webServer: {
    command: "node apps/mobile/scripts/screen-lab.mjs start-currency-live-lab",
    cwd: root, url: "http://127.0.0.1:8082", timeout: 180000,
    stdout: "pipe", stderr: "pipe", reuseExistingServer: false, env: { CI: "1", BROWSER: "none" },
  },
});
