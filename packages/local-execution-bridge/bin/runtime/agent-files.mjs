import {
  chmodSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { platform } from "node:os";
import { fileURLToPath } from "node:url";

export function bridgeConfigPath() {
  return (
    process.env.OPENBROWSERAGENT_LOCAL_EXECUTION_CONFIG ||
    resolve(
      dirname(fileURLToPath(import.meta.url)),
      "..",
      "local-execution-bridge.config.json",
    )
  );
}

export function agentsDir() {
  return join(dirname(bridgeConfigPath()), "agents");
}

export function ensurePrivateDir(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (platform() !== "win32") chmodSync(dir, 0o700);
}

export function ownedPrivately(path) {
  if (platform() === "win32") return true;
  const stat = statSync(path);
  return stat.uid === process.getuid() && (stat.mode & 0o077) === 0;
}

export function relayAddress(dir, pid) {
  return platform() === "win32"
    ? `\\\\.\\pipe\\openbrowseragent-agents-${pid}`
    : join(dir, `${pid}.sock`);
}

export function writePrivateJson(path, value) {
  ensurePrivateDir(dirname(path));
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, {
    mode: 0o600,
  });
  renameSync(temporary, path);
}

export function readJsonFile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

export function removeQuietly(path) {
  rmSync(path, { force: true });
}

export function liveRelays(dir) {
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => /^\d+\.json$/.test(name))
    .map((name) => readJsonFile(join(dir, name)))
    .filter((entry) => entry && isAlive(entry.pid))
    .sort((a, b) => b.startedAt - a.startedAt);
}

export function toolCachePath(dir, agentId) {
  return join(dir, `tools-${agentId}.json`);
}

function isAlive(pid) {
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

export function lineReader(onMessage) {
  let buffer = "";
  return (chunk) => {
    buffer += chunk.toString("utf8");
    let index = buffer.indexOf("\n");
    while (index >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (line) {
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          message = undefined;
        }
        if (message && typeof message === "object") onMessage(message);
      }
      index = buffer.indexOf("\n");
    }
  };
}

export function writeLine(stream, message) {
  if (!stream?.writable) return;
  stream.write(`${JSON.stringify(message)}\n`);
}
