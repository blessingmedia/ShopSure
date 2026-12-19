import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/workspace-login",
  fullyParallel: true,
  workers: 4,
  webServer: [4174, 4175].map((port, index) => ({
    command: `npm run preview -- --configLoader runner --host 127.0.0.1 --strictPort --port ${port} --outDir dist-${index ? "control" : "operator"}`,
    url: `http://127.0.0.1:${port}`,
  })),
  projects: [
    { name: "operations", use: { baseURL: "http://127.0.0.1:4174" } },
    { name: "control", use: { baseURL: "http://127.0.0.1:4175" } },
  ],
});
