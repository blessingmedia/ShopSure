import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig({
  testDir: "./dev/tests",
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  expect: { timeout: 20000 },
  outputDir: "./test-results-screen-lab",
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:8082",
    browserName: "chromium",
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [320, 360, 393, 412].map(width => ({
    name: "mobile-" + width,
    use: { viewport: { width, height: 844 } },
  })),
  webServer: {
    command: "npm run screen-lab -w @shopsure/mobile",
    cwd: root,
    url: "http://127.0.0.1:8082/screen-lab",
    timeout: 180000,
    stdout: "pipe",
    stderr: "pipe",
    reuseExistingServer: false,
    env: { CI: "1", BROWSER: "none" },
  },
});
