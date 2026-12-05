#!/usr/bin/env node
import { existsSync, readdirSync, rmSync, rmdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { platform } from "node:os";
import { dirname, join } from "node:path";
import {
  HOST_NAME,
  browsersFor,
  installPaths,
  nativeHostDir,
  nativeHostRegistryKeys,
  openBrowserAgentDir,
  parseArgs,
  readJson,
  readRegistryValue,
  readInstalledPaths,
  resolvePath,
  runtimeDir,
  stringArg,
} from "./install-support.mjs";

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(`Usage:
  openbrowseragent-local-execution-bridge uninstall [options]

Options:
  --browser <target|all>       Browser target. Default: all
  --keep-config               Keep bridge shell config
  --config <path>             Bridge config path
  --bridge <path>             Runtime path
  --wrapper <path>            Wrapper path
  --manifest <path>           Native Messaging manifest path`);
  process.exit(0);
}
const targets = browsersFor(stringArg(args.browser || "all").toLowerCase());
const paths = installPaths(args);
const keepConfig = args["keep-config"] === true || args.keepConfig === true;
const removed = [];
const missing = [];
const registryKeys = [];
const kept = new Set(keepConfig ? [paths.configPath] : []);
const manifests = stringArg(args.manifest)
  ? [resolvePath(stringArg(args.manifest))]
  : targets.map((browser) => join(nativeHostDir(browser), `${HOST_NAME}.json`));
for (const path of new Set(manifests)) removeFile(path);
if (platform() === "win32") {
  const keys = new Set();
  for (const browser of targets) {
    const { own, fallback } = nativeHostRegistryKeys(browser);
    keys.add(own);
    if (fallback && manifests.includes(readRegistryValue(fallback)))
      keys.add(fallback);
  }
  for (const key of keys) {
    const result = spawnSync("reg", ["delete", key, "/f"], {
      stdio: "pipe",
      windowsHide: true,
    });
    if (result.status === 0) {
      removed.push(key);
      registryKeys.push(key);
    } else missing.push(key);
  }
}
for (const browser of browsersFor("all")) {
  const manifest = readJson(join(nativeHostDir(browser), `${HOST_NAME}.json`));
  if (manifest?.name !== HOST_NAME) continue;
  try {
    const installed = readInstalledPaths(manifest.path);
    for (const path of Object.values(installed)) kept.add(path);
    kept.add(runtimeDir(installed.bridgePath));
    kept.add(join(dirname(installed.configPath), "agents"));
  } catch {
    for (const path of Object.values(paths)) kept.add(path);
  }
}
for (const path of Object.values(paths)) if (!kept.has(path)) removeFile(path);
for (const path of [
  runtimeDir(paths.bridgePath),
  join(dirname(paths.configPath), "agents"),
])
  if (!kept.has(path)) removeDirectory(path);
try {
  const root = openBrowserAgentDir();
  if (existsSync(root) && !readdirSync(root).length) {
    rmdirSync(root);
    removed.push(root);
  }
} catch {}
console.log(
  JSON.stringify(
    {
      success: true,
      removed,
      missing,
      registryKeys,
      kept: Object.values(paths).filter((path) => kept.has(path)),
      note: "If an extension-side bridge configuration still exists in OpenBrowserAgent settings, delete it there too.",
    },
    null,
    2,
  ),
);

function removeDirectory(path) {
  if (!existsSync(path)) return;
  rmSync(path, { recursive: true, force: true });
  removed.push(path);
}

function removeFile(path) {
  if (!existsSync(path)) {
    missing.push(path);
    return;
  }
  rmSync(path, { force: true });
  removed.push(path);
}
