import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { sharedDemoPlugin } from "./dev/sharedDemoStore.js";

export default defineConfig({
  plugins: [
    react(),
    sharedDemoPlugin(
      fileURLToPath(
        new URL("./.local-demo/shared-state.json", import.meta.url),
      ),
    ),
  ],
  server: {
    host: "0.0.0.0",
    watch: {
      ignored: [
        "**/.local-demo/**",
        "**/playwright-report/**",
        "**/test-results*/**",
        "**/docs/verification/**",
        "**/assets-source/**",
      ],
      awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 50 },
    },
  },
});
