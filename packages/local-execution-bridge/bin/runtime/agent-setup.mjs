import {
  AGENT_ID_PATTERN,
  AGENT_MESSAGE,
  AGENT_PROTOCOL_VERSION,
  AGENT_SETUP,
  AGENT_TOKEN_ENV,
  AGENT_TOKEN_PATTERN,
} from "./agent-protocol.mjs";
import {
  agentsDir,
  removeQuietly,
  toolCachePath,
  writePrivateJson,
} from "./agent-files.mjs";
import {
  LOCAL_CLIS,
  agentClient,
  detectExecutable,
  runCli,
} from "./local-clis.mjs";

export const WRAPPER_ENV = "OPENBROWSERAGENT_LOCAL_EXECUTION_WRAPPER";
const MASK = "••••";

export function handleAgentSetup(message) {
  const operation = String(message.operation || "");
  try {
    return {
      type: AGENT_MESSAGE.setupResult,
      operation,
      protocol: AGENT_PROTOCOL_VERSION,
      ok: true,
      ...runOperation(operation, message),
    };
  } catch (error) {
    return {
      type: AGENT_MESSAGE.setupResult,
      operation,
      protocol: AGENT_PROTOCOL_VERSION,
      ok: false,
      code: error.code || "failed",
      error: error.message,
    };
  }
}

function runOperation(operation, message) {
  if (operation === AGENT_SETUP.detect) return detect();
  const agent = String(message.agent || "");
  if (!AGENT_ID_PATTERN.test(agent)) throw setupError("badAgent", agent);
  if (operation === AGENT_SETUP.disconnect) return disconnect(agent);
  const client = installedClient(agent);
  const server = mcpServerCommand(agent);
  if (operation === AGENT_SETUP.preview)
    return {
      command: [client.path, ...client.cli.mcp.add(server, MASK)],
      server,
    };
  if (operation !== AGENT_SETUP.connect)
    throw setupError("unknownOperation", operation);
  const token = String(message.token || "");
  if (!AGENT_TOKEN_PATTERN.test(token)) throw setupError("badToken", "token");
  runCli(client.path, client.cli.mcp.remove());
  const result = runCli(client.path, client.cli.mcp.add(server, token));
  if (result.error || result.status !== 0)
    throw setupError("commandFailed", commandOutput(result));
  writeToolCache(agent, message.cache);
  return { output: commandOutput(result), server };
}

function detect() {
  return {
    wrapper: process.env[WRAPPER_ENV] || "",
    agents: LOCAL_CLIS.filter((cli) => cli.mcp).map((cli) => {
      const found = detectExecutable(cli, true);
      return {
        id: cli.agentId,
        name: cli.name,
        installed: !!found,
        version: found?.version || "",
      };
    }),
    server: {
      command: process.env[WRAPPER_ENV] || "",
      args: ["mcp", "--agent", "<agent>"],
      env: [AGENT_TOKEN_ENV],
    },
  };
}

function disconnect(agent) {
  removeQuietly(toolCachePath(agentsDir(), agent));
  const cli = agentClient(agent);
  const found = cli && detectExecutable(cli, true);
  if (!found) return { removed: false };
  const result = runCli(found.path, cli.mcp.remove());
  return {
    removed: !result.error && result.status === 0,
    output: commandOutput(result),
  };
}

function installedClient(agent) {
  const cli = agentClient(agent);
  if (!cli) throw setupError("unknownAgent", agent);
  const found = detectExecutable(cli, true);
  if (!found) throw setupError("notInstalled", cli.name);
  return { cli, path: found.path };
}

export function mcpServerCommand(agent) {
  const wrapper = process.env[WRAPPER_ENV];
  if (!wrapper)
    throw setupError(
      "outdatedHost",
      "Run the install command again to update the connector.",
    );
  return [wrapper, "mcp", "--agent", agent];
}

function writeToolCache(agent, cache) {
  if (!cache || !Array.isArray(cache.tools)) return;
  writePrivateJson(toolCachePath(agentsDir(), agent), {
    tools: cache.tools,
    instructions: String(cache.instructions || ""),
  });
}

function commandOutput(result) {
  return [result.error?.message, result.stdout, result.stderr]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);
}

function setupError(code, message) {
  return Object.assign(new Error(message), { code });
}
