import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const cwd = fileURLToPath(new URL("../", import.meta.url));
const root = fileURLToPath(new URL("../../../", import.meta.url));
const action = process.argv[2];
const env = {
  ...process.env,
  EXPO_NO_DOTENV: "1",
  EXPO_PUBLIC_API_URL: "",
  EXPO_PUBLIC_SHOPSURE_SCREEN_LAB: "1",
  EXPO_PUBLIC_SHOPSURE_DEMO: "",
};
if (action === "setup") {
  const modules = JSON.parse(readFileSync(require.resolve("expo/bundledNativeModules.json"), "utf8"));
  const version = modules["react-native-web"];
  if (!version) throw Error("Expo SDK does not declare a React Native Web version.");
  // Optional development-only installation; leave the native lockfile intact.
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npm, ["install", "--no-save", "--package-lock=false",
    "--workspace", "@shopsure/mobile", "react-native-web@" + version],
    { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else if (action === "start") {
  try { require.resolve("react-native-web"); } catch {
    throw Error("Run npm run setup:screen-lab -w @shopsure/mobile first.");
  }
  const result = spawnSync(process.execPath, [
    require.resolve("expo/bin/cli"), "start", "--web", "--localhost", "--port", "8082"
  ], { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else throw Error("Use setup or start.");
