import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { sharedDemoPlugin } from "./dev/sharedDemoStore.js";
import { validateStaffReleaseEnvironment } from "./dev/staffReleaseEnvironment.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const workspace = env.VITE_SHOPSURE_WORKSPACE;
  if (mode === "staff-release") validateStaffReleaseEnvironment(env);
  if (workspace && !["operator", "control"].includes(workspace)) {
    throw new Error("Invalid VITE_SHOPSURE_WORKSPACE");
  }
  if (env.VITE_API_BASE_URL && !workspace) {
    throw new Error(
      "VITE_API_BASE_URL requires a live VITE_SHOPSURE_WORKSPACE",
    );
  }
  if (workspace) {
    const title =
      workspace === "control" ? "ShopSure Control" : "ShopSure Operations";
    return {
      publicDir: false,
      resolve: {
        dedupe: ["react", "react-dom"],
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
      },
      plugins: [
        react(),
        {
          name: "shopsure-live-workspace",
          transformIndexHtml: {
            order: "pre",
            handler:
              () => `<!doctype html><html lang="en"><head><meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
            </head><body><div id="root"></div><script type="module" src="/src/live/main.jsx"></script></body></html>`,
          },
        },
      ],
    };
  }
  return {
    resolve: {
      dedupe: ["react", "react-dom"],
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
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
  };
});
