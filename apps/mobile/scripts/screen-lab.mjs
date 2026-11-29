import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const require = createRequire(import.meta.url);
const cwd = fileURLToPath(new URL("../", import.meta.url));
const root = fileURLToPath(new URL("../../../", import.meta.url));
const action = process.argv[2];
const env = {
  ...process.env,
  EXPO_NO_DOTENV: "1",
  EXPO_PUBLIC_API_URL: ["start-live-lab", "start-currency-live-lab"].includes(action) ? "http://127.0.0.1:8082" : "",
  EXPO_PUBLIC_SHOPSURE_SCREEN_LAB: "1",
  EXPO_PUBLIC_SHOPSURE_CURRENCY_LAB: ["start-currency-lab", "start-currency-live-lab"].includes(action) ? "1" : "",
  EXPO_PUBLIC_SHOPSURE_DEMO: "",
};
if (action === "setup") {
  const modules = JSON.parse(readFileSync(require.resolve("expo/bundledNativeModules.json"), "utf8"));
  const version = modules["react-native-web"];
  if (!version) throw Error("Expo SDK does not declare a React Native Web version.");
  // npm lifecycle scripts inherit workspace selection and local-prefix state.
  // Install at the monorepo root without a workspace filter; preserve its lock.
  const npmEnv = { ...process.env };
  for (const key of Object.keys(npmEnv)) {
    if (/^npm_config_(workspace|workspaces|include_workspace_root|local_prefix|prefix|package_lock|save)$/i.test(key))
      delete npmEnv[key];
  }
  npmEnv.INIT_CWD = root;
  const npmCli = process.env.npm_execpath;
  if (!npmCli) throw Error("Run setup through npm run.");
  const lockBefore = readFileSync(resolve(root, "package-lock.json"), "utf8");
  const result = spawnSync(process.execPath, [npmCli, "--prefix", root,
    "install", "--no-save", "--package-lock=true", "--include-workspace-root",
    "--no-audit", "--no-fund", "react-native-web@" + version],
    { cwd: root, env: npmEnv, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  const resolved = require.resolve("react-native-web");
  if (lockBefore !== readFileSync(resolve(root, "package-lock.json"), "utf8"))
    throw Error("Unexpected lockfile change; inspect before proceeding.");
  console.log("React Native Web resolved:", resolved);
} else if (["start", "start-live-lab", "start-currency-lab", "start-currency-live-lab"].includes(action)) {
  try { require.resolve("react-native-web"); } catch {
    throw Error("Run npm run setup:screen-lab -w @shopsure/mobile first.");
  }
  const result = spawnSync(process.execPath, [
    require.resolve("expo/bin/cli"), "start", "--web", "--localhost", "--port", "8082"
  ], { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else throw Error("Use setup, start, start-live-lab, start-currency-lab or start-currency-live-lab.");
