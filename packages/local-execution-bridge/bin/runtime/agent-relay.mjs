import { randomUUID } from "node:crypto";
import { chmodSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { platform } from "node:os";
import { AGENT_MESSAGE, AGENT_PROTOCOL_VERSION } from "./agent-protocol.mjs";
import {
  agentsDir,
  ensurePrivateDir,
  lineReader,
  relayAddress,
  removeQuietly,
  writeLine,
  writePrivateJson,
} from "./agent-files.mjs";

const FROM_AGENT = new Set([AGENT_MESSAGE.call, AGENT_MESSAGE.cancel]);
const TO_AGENT = new Set([
  AGENT_MESSAGE.accept,
  AGENT_MESSAGE.reject,
  AGENT_MESSAGE.tools,
  AGENT_MESSAGE.result,
  AGENT_MESSAGE.close,
]);
const ENDING = new Set([AGENT_MESSAGE.reject, AGENT_MESSAGE.close]);
const MAX_LINE_BYTES = 1024 * 1024;

export function createAgentRelay(send) {
  const dir = agentsDir();
  const address = relayAddress(dir, process.pid);
  const infoPath = join(dir, `${process.pid}.json`);
  const connections = new Map();
  let server;
  let ready = false;

  function listening() {
    send({
      type: AGENT_MESSAGE.listening,
      address,
      protocol: AGENT_PROTOCOL_VERSION,
    });
  }

  function listen() {
    if (server) {
      if (ready) listening();
      return;
    }
    ensurePrivateDir(dir);
    if (platform() !== "win32") removeQuietly(address);
    server = createServer(accept);
    server.on("error", (error) => {
      send({ type: AGENT_MESSAGE.listening, error: error.message });
      server = undefined;
    });
    server.listen(address, () => {
      if (platform() !== "win32") chmodSync(address, 0o600);
      writePrivateJson(infoPath, {
        pid: process.pid,
        address,
        protocol: AGENT_PROTOCOL_VERSION,
        startedAt: Date.now(),
      });
      ready = true;
      listening();
    });
  }

  function accept(socket) {
    const connection = randomUUID();
    let opened = false;
    let pending = 0;
    socket.on("data", (chunk) => {
      pending += chunk.length;
      if (pending > MAX_LINE_BYTES) socket.destroy();
    });
    socket.on(
      "data",
      lineReader((message) => {
        pending = 0;
        if (!opened) {
          if (message.type !== AGENT_MESSAGE.open) {
            socket.destroy();
            return;
          }
          opened = true;
          connections.set(connection, socket);
          send({
            type: AGENT_MESSAGE.open,
            connection,
            token: String(message.token || ""),
            agent: String(message.agent || ""),
            client: message.client || {},
            cwd: String(message.cwd || ""),
          });
          return;
        }
        if (FROM_AGENT.has(message.type)) send({ ...message, connection });
      }),
    );
    socket.on("close", () => {
      if (connections.delete(connection))
        send({ type: AGENT_MESSAGE.close, connection });
    });
    socket.on("error", () => undefined);
  }

  function handles(message) {
    return TO_AGENT.has(message.type);
  }

  function fromExtension(message) {
    const socket = connections.get(message.connection);
    if (!socket) return;
    const { connection: _connection, ...forwarded } = message;
    writeLine(socket, forwarded);
    if (!ENDING.has(message.type)) return;
    connections.delete(message.connection);
    socket.end();
  }

  function stop() {
    for (const socket of connections.values()) socket.destroy();
    connections.clear();
    server?.close();
    server = undefined;
    removeQuietly(infoPath);
    if (platform() !== "win32") removeQuietly(address);
  }

  return { listen, handles, fromExtension, stop };
}
