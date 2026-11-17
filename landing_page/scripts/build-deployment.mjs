import { spawnSync } from "node:child_process";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repositoryRoot = path.resolve(landingDirectory, "..");
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

const build = spawnSync(
  npmCommand,
  [
    "run",
    "build",
    "--workspace=@shopsure/web",
    "--",
    "--base=/workspace-assets/",
    "--outDir=../../landing_page/dist/workspace-assets",
    "--emptyOutDir=false",
  ],
  {
    cwd: repositoryRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);

if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const workspaceDirectory = path.join(
  landingDirectory,
  "dist",
  "workspace-assets",
);
const workspaceHtml = await readFile(
  path.join(workspaceDirectory, "index.html"),
  "utf8",
);
const workspaceAssets = await readdir(path.join(workspaceDirectory, "assets"));

if (!workspaceHtml.includes("/workspace-assets/assets/")) {
  throw new Error(
    "The workspace build is missing its /workspace-assets/ public base path.",
  );
}
if (!workspaceAssets.some((asset) => asset.endsWith(".js"))) {
  throw new Error("The workspace build did not produce JavaScript assets.");
}
await access(path.join(landingDirectory, "dist", "index.html"));

console.log(
  "ShopSure deployment output is ready in landing_page/dist (public site and workspace assets).",
);
