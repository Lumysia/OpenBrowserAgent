import { spawnSync } from "node:child_process";
import { homedir, platform } from "node:os";
import { AGENT_MCP_SERVER_NAME, AGENT_TOKEN_ENV } from "./agent-protocol.mjs";

const env = (token) => `${AGENT_TOKEN_ENV}=${token}`;

export const LOCAL_CLIS = [
  {
    id: "claude",
    agentId: "claude-code",
    name: "Claude Code",
    command: "claude",
    mcp: {
      add: (server, token) => [
        "mcp",
        "add",
        "--scope",
        "user",
        AGENT_MCP_SERVER_NAME,
        "-e",
        env(token),
        "--",
        ...server,
      ],
      remove: () => ["mcp", "remove", "--scope", "user", AGENT_MCP_SERVER_NAME],
    },
  },
  {
    id: "codex",
    agentId: "codex",
    name: "OpenAI Codex",
    command: "codex",
    mcp: {
      add: (server, token) => [
        "mcp",
        "add",
        AGENT_MCP_SERVER_NAME,
        "--env",
        env(token),
        "--",
        ...server,
      ],
      remove: () => ["mcp", "remove", AGENT_MCP_SERVER_NAME],
    },
  },
  {
    id: "opencode",
    agentId: "opencode",
    name: "OpenCode",
    command: "opencode",
    mcp: {
      add: (server, token) => [
        "mcp",
        "add",
        AGENT_MCP_SERVER_NAME,
        "--env",
        env(token),
        "--",
        ...server,
      ],
      remove: () => ["mcp", "remove", AGENT_MCP_SERVER_NAME],
    },
  },
  { id: "gemini", name: "Gemini CLI", command: "gemini" },
  { id: "qwen", name: "Qwen Code", command: "qwen" },
  { id: "goose", name: "Goose", command: "goose" },
  { id: "aider", name: "Aider", command: "aider" },
  { id: "crush", name: "Crush", command: "crush" },
  { id: "amp", name: "Amp", command: "amp" },
  { id: "cursor-agent", name: "Cursor Agent", command: "cursor-agent" },
  { id: "junie", name: "Junie", command: "junie" },
  { id: "antigravity", name: "Antigravity CLI", command: "antigravity" },
  { id: "gravity-index", name: "Gravity Index", command: "gravity-index" },
  { id: "agents-cli", name: "Google Agents CLI", command: "agents-cli" },
];

export function agentClient(agentId) {
  return LOCAL_CLIS.find((cli) => cli.mcp && cli.agentId === agentId);
}

export function detectLocalCli({ loginShell = false } = {}) {
  return LOCAL_CLIS.map((candidate) =>
    detectExecutable(candidate, loginShell),
  ).filter(Boolean);
}

export function detectExecutable(candidate, loginShell = false) {
  const path = locateExecutable(candidate.command, loginShell);
  if (!path) return null;
  const result = runCli(path, ["--version"], 3000);
  const stdout = String(result.stdout || "").trim();
  const stderr = String(result.stderr || "").trim();
  const output = (stdout || stderr).split(/\r?\n/)[0]?.trim() || "";
  return {
    id: candidate.id,
    name: candidate.name,
    command: candidate.command,
    path,
    available: true,
    version: output.slice(0, 160),
    status: result.error
      ? result.error.code === "ETIMEDOUT"
        ? "timeout"
        : "error"
      : result.status === 0
        ? "available"
        : "error",
  };
}

export function runCli(path, args, timeout = 20_000) {
  const windowsScript = platform() === "win32" && /\.(cmd|bat)$/i.test(path);
  return spawnSync(
    windowsScript ? process.env.ComSpec || "cmd.exe" : path,
    windowsScript
      ? ["/d", "/s", "/c", [path, ...args].map(windowsQuote).join(" ")]
      : args,
    {
      cwd: homedir(),
      encoding: "utf8",
      timeout,
      windowsHide: true,
      windowsVerbatimArguments: windowsScript,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
}

function windowsQuote(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function locateExecutable(command, loginShell) {
  if (platform() === "win32")
    return firstPath(
      spawnSync("where.exe", [command], {
        encoding: "utf8",
        timeout: 2000,
        windowsHide: true,
      }),
    );
  const lookup = (shell, flags, timeout) =>
    firstPath(
      spawnSync(shell, [flags, 'command -v "$1"', "sh", command], {
        encoding: "utf8",
        timeout,
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  const inherited = lookup("sh", "-c", 1000);
  if (inherited || !loginShell) return inherited;
  return lookup(process.env.SHELL || "sh", "-lc", 5000);
}

function firstPath(result) {
  if (result.status !== 0) return "";
  return (
    String(result.stdout || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.startsWith("/") || /^[a-z]:\\/i.test(line)) || ""
  );
}
