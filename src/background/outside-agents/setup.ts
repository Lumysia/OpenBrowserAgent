import {
  AGENT_MESSAGE,
  AGENT_SETUP,
} from "../../../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";
import { BRIDGE_MESSAGE } from "../../shared/local-execution-bridge-protocol";
import { LOCAL_EXECUTION_BRIDGE_DEFAULT_HOST_NAME } from "../../shared/local-execution-bridges";
import {
  createOutsideAgentToken,
  OUTSIDE_AGENT_DEFAULTS,
  type OutsideAgent,
} from "../../shared/outside-agents";
import {
  OUTSIDE_AGENTS_RUNTIME_MESSAGE_TYPE,
  OUTSIDE_HOST_STATE,
  type OutsideAgentDetection,
  type OutsideAgentPreview,
  type OutsideAgentsStatus,
} from "../../shared/outside-agents-runtime";
import { respondWith, type RuntimeReply } from "../../shared/runtime-messages";
import { storage } from "../../shared/storage";
import { recordOf, trimmedString } from "../../shared/values";
import {
  NativeHostUnavailableError,
  requestNativeHost,
} from "../native-request";
import { outsideRelayStatus } from "./relay";
import { outsideSessions, sessionTools } from "./sessions";

const SETUP_TIMEOUT_MS = 45_000;
const DETECT_TIMEOUT_MS = 20_000;

class OutdatedHostError extends Error {}

function setupRequest(
  operation: string,
  fields: Record<string, unknown> = {},
  timeoutMs = SETUP_TIMEOUT_MS,
) {
  return requestNativeHost<Record<string, unknown>>({
    hostName: LOCAL_EXECUTION_BRIDGE_DEFAULT_HOST_NAME,
    message: { type: AGENT_MESSAGE.setup, operation, ...fields },
    timeoutMs,
    timeoutError: () => new Error("The connector did not answer in time."),
    reply(message) {
      if (message.type === BRIDGE_MESSAGE.error)
        throw new OutdatedHostError(trimmedString(message.error));
      if (message.type !== AGENT_MESSAGE.setupResult) return undefined;
      if (message.ok === false) {
        if (message.code === "outdatedHost")
          throw new OutdatedHostError(trimmedString(message.error));
        throw new Error(
          trimmedString(message.error) || "The connector reported an error.",
        );
      }
      return message;
    },
  });
}

async function detect(): Promise<OutsideAgentDetection> {
  try {
    const result = await setupRequest(
      AGENT_SETUP.detect,
      {},
      DETECT_TIMEOUT_MS,
    );
    const server = recordOf(result.server);
    return {
      host: trimmedString(result.wrapper)
        ? OUTSIDE_HOST_STATE.ready
        : OUTSIDE_HOST_STATE.outdated,
      agents: (Array.isArray(result.agents) ? result.agents : []).map(
        (value) => {
          const agent = recordOf(value);
          return {
            id: trimmedString(agent.id),
            name: trimmedString(agent.name),
            installed: agent.installed === true,
            version: trimmedString(agent.version),
          };
        },
      ),
      serverCommand: trimmedString(server.command),
    };
  } catch (error) {
    if (error instanceof OutdatedHostError)
      return {
        host: OUTSIDE_HOST_STATE.outdated,
        agents: [],
        serverCommand: "",
        error: error.message,
      };
    if (error instanceof NativeHostUnavailableError)
      return {
        host: OUTSIDE_HOST_STATE.missing,
        agents: [],
        serverCommand: "",
        error: error.message,
      };
    throw error;
  }
}

async function preview(agent: string): Promise<OutsideAgentPreview> {
  const result = await setupRequest(AGENT_SETUP.preview, { agent });
  return {
    command: Array.isArray(result.command) ? result.command.map(String) : [],
  };
}

async function connect(agent: string, name: string) {
  const existing = (await storage.outsideAgents.get()).find(
    (item) => item.id === agent,
  );
  const entry: OutsideAgent = {
    id: agent,
    name: name || agent,
    token: createOutsideAgentToken(),
    access: existing?.access ?? OUTSIDE_AGENT_DEFAULTS.access,
    scripts: existing?.scripts ?? OUTSIDE_AGENT_DEFAULTS.scripts,
    connectedAt: Date.now(),
  };
  const result = await setupRequest(AGENT_SETUP.connect, {
    agent,
    token: entry.token,
    cache: await sessionTools(entry),
  });
  await storage.outsideAgents.update((items) => [
    ...items.filter((item) => item.id !== agent),
    entry,
  ]);
  return { output: trimmedString(result.output) };
}

async function disconnect(agent: string) {
  const result = await setupRequest(AGENT_SETUP.disconnect, { agent }).catch(
    () => ({ removed: false }),
  );
  await storage.outsideAgents.update((items) =>
    items.filter((item) => item.id !== agent),
  );
  return { removed: result.removed === true };
}

async function status(): Promise<OutsideAgentsStatus> {
  return {
    relay: outsideRelayStatus(),
    sessions: await Promise.all(
      outsideSessions().map(async (session) => ({
        agentId: session.entry.id,
        title: session.title,
        chatId: (await session.chat?.catch(() => undefined))?.chatId,
      })),
    ),
  };
}

export function handleOutsideAgentsMessage(
  message: unknown,
  sendResponse: (reply: RuntimeReply) => void,
) {
  const request = recordOf(message);
  if (request.type !== OUTSIDE_AGENTS_RUNTIME_MESSAGE_TYPE) return false;
  const agent = trimmedString(request.agent);
  const work =
    request.operation === "status"
      ? status()
      : request.operation === "detect"
        ? detect()
        : request.operation === "preview"
          ? preview(agent)
          : request.operation === "connect"
            ? connect(agent, trimmedString(request.name))
            : request.operation === "disconnect"
              ? disconnect(agent)
              : Promise.reject(new Error("Unknown local agents operation."));
  return respondWith<unknown>(work, sendResponse);
}
