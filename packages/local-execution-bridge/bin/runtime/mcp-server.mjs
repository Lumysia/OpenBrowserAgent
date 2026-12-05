import { createConnection } from "node:net";
import { platform } from "node:os";
import {
  AGENT_MESSAGE,
  AGENT_PROTOCOL_VERSION,
  AGENT_TOKEN_ENV,
} from "./agent-protocol.mjs";
import {
  agentsDir,
  lineReader,
  liveRelays,
  ownedPrivately,
  readJsonFile,
  toolCachePath,
  writeLine,
  writePrivateJson,
} from "./agent-files.mjs";

const LATEST_PROTOCOL = "2025-06-18";
const STARTUP_WAIT_MS = 1500;
const CALL_WAIT_MS = 4000;
const OPEN_TIMEOUT_MS = 5000;
const POLL_MS = 250;
const NOT_CONNECTED =
  "OpenBrowserAgent is not connected. Ask the user to open their browser with OpenBrowserAgent (Settings → Local agents shows whether this agent is on), then try again.";

const agent = argument("--agent") || "mcp";
const token = process.env[AGENT_TOKEN_ENV] || "";
const dir = agentsDir();
const cachePath = toolCachePath(dir, agent);
const cached = readJsonFile(cachePath) || {};
let tools = Array.isArray(cached.tools) ? cached.tools : [];
let instructions = String(cached.instructions || "");
let clientInfo = {};
let initialized = false;
let link;
let connecting;
let ended = "";
let lastError = "";
const pending = new Map();

process.stdin.on(
  "data",
  lineReader((message) => {
    handle(message).catch((error) =>
      respondError(message.id, -32603, error.message),
    );
  }),
);
process.stdin.on("end", () => {
  link?.socket.end();
  process.exit(0);
});

async function handle(message) {
  const { id, method, params = {} } = message;
  if (method === "initialize") {
    clientInfo = params.clientInfo || {};
    await connect(STARTUP_WAIT_MS);
    respond(id, {
      protocolVersion: params.protocolVersion || LATEST_PROTOCOL,
      capabilities: { tools: { listChanged: true } },
      serverInfo: {
        name: "openbrowseragent",
        title: "OpenBrowserAgent",
        version: String(AGENT_PROTOCOL_VERSION),
      },
      instructions: instructions || NOT_CONNECTED,
    });
    return;
  }
  if (method === "notifications/initialized") {
    initialized = true;
    return;
  }
  if (method === "notifications/cancelled") {
    const callId = String(params.requestId ?? "");
    if (pending.has(callId))
      writeLine(link?.socket, { type: AGENT_MESSAGE.cancel, id: callId });
    return;
  }
  if (id === undefined) return;
  if (method === "ping") return respond(id, {});
  if (method === "tools/list") return respond(id, { tools });
  if (method === "tools/call") return respond(id, await call(id, params));
  respondError(id, -32601, `Method not found: ${method}`);
}

async function call(id, params) {
  const active = await connect(CALL_WAIT_MS);
  if (!active) return failure(ended || lastError || NOT_CONNECTED);
  const callId = String(id);
  return new Promise((resolve) => {
    pending.set(callId, resolve);
    writeLine(active.socket, {
      type: AGENT_MESSAGE.call,
      id: callId,
      name: String(params.name || ""),
      arguments: params.arguments || {},
    });
  });
}

async function connect(waitMs) {
  if (ended) return undefined;
  if (link) return link;
  connecting ??= open(waitMs).finally(() => {
    connecting = undefined;
  });
  return connecting;
}

async function open(waitMs) {
  const deadline = Date.now() + waitMs;
  do {
    for (const relay of trustedRelays()) {
      let rejected = false;
      const opened = await openRelay(relay.address).catch((error) => {
        lastError = error.message;
        rejected = !!error.rejected;
        return undefined;
      });
      if (opened) return opened;
      if (ended || rejected) return undefined;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  } while (Date.now() < deadline);
  return undefined;
}

function trustedRelays() {
  try {
    if (!ownedPrivately(dir)) return [];
  } catch {
    return [];
  }
  return liveRelays(dir).filter(
    (relay) => platform() === "win32" || ownedPrivately(relay.address),
  );
}

function openRelay(address) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(address);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("OpenBrowserAgent did not answer."));
    }, OPEN_TIMEOUT_MS);
    let accepted;
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    socket.on("connect", () =>
      writeLine(socket, {
        type: AGENT_MESSAGE.open,
        token,
        agent,
        client: {
          name: String(clientInfo.name || ""),
          version: String(clientInfo.version || ""),
        },
        cwd: process.cwd(),
      }),
    );
    socket.on("close", () => {
      clearTimeout(timer);
      if (!accepted) reject(new Error(lastError || NOT_CONNECTED));
      if (link?.socket !== socket) return;
      link = undefined;
      for (const resolve of pending.values())
        resolve(
          failure(
            ended ||
              "OpenBrowserAgent disconnected (the browser closed or the extension reloaded). Try again.",
          ),
        );
      pending.clear();
    });
    socket.on(
      "data",
      lineReader((message) => {
        if (message.type === AGENT_MESSAGE.accept) {
          clearTimeout(timer);
          accepted = { socket };
          link = accepted;
          lastError = "";
          updateTools(message);
          resolve(accepted);
        } else if (message.type === AGENT_MESSAGE.reject) {
          clearTimeout(timer);
          lastError = String(message.error || NOT_CONNECTED);
          if (message.final) ended = lastError;
          reject(Object.assign(new Error(lastError), { rejected: true }));
        } else if (message.type === AGENT_MESSAGE.tools) {
          updateTools(message);
        } else if (message.type === AGENT_MESSAGE.result) {
          const resolve = pending.get(String(message.id));
          pending.delete(String(message.id));
          resolve?.({
            content: Array.isArray(message.content) ? message.content : [],
            isError: !!message.isError,
          });
        } else if (message.type === AGENT_MESSAGE.close && message.error) {
          ended = String(message.error);
        }
      }),
    );
  });
}

function updateTools(message) {
  const next = Array.isArray(message.tools) ? message.tools : tools;
  const nextInstructions = String(message.instructions ?? instructions);
  const changed = JSON.stringify(next) !== JSON.stringify(tools);
  tools = next;
  instructions = nextInstructions;
  if (changed || nextInstructions !== cached.instructions)
    try {
      writePrivateJson(cachePath, { tools, instructions });
    } catch {}
  if (changed && initialized)
    send({ jsonrpc: "2.0", method: "notifications/tools/list_changed" });
}

function failure(text) {
  return { content: [{ type: "text", text }], isError: true };
}

function respond(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function respondError(id, code, message) {
  if (id === undefined) return;
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? String(process.argv[index + 1] || "") : "";
}
