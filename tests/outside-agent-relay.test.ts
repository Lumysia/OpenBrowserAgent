import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdtemp, rm, stat, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_MESSAGE,
  AGENT_TOKEN_ENV,
} from "../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";

const BRIDGE = resolve("packages/local-execution-bridge/bin/bridge.mjs");
const TOKEN = "ab".repeat(16);

type Message = Record<string, any>;

function reader(
  child: ChildProcessWithoutNullStreams,
  parse: (buffer: Buffer) => { messages: Message[]; rest: Buffer },
) {
  let buffer: Buffer = Buffer.alloc(0);
  const messages: Message[] = [];
  const waiters: Array<() => void> = [];
  child.stdout.on("data", (chunk) => {
    const parsed = parse(Buffer.concat([buffer, chunk]));
    buffer = parsed.rest;
    messages.push(...parsed.messages);
    waiters.splice(0).forEach((wake) => wake());
  });
  return async (match: (message: Message) => boolean, timeoutMs = 8000) => {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const index = messages.findIndex(match);
      if (index >= 0) return messages.splice(index, 1)[0];
      if (Date.now() > deadline) throw new Error("Timed out waiting");
      await new Promise<void>((wake) => {
        waiters.push(wake);
        setTimeout(wake, 100);
      });
    }
  };
}

function nativeFrames(buffer: Buffer) {
  const messages: Message[] = [];
  while (buffer.length >= 4 && buffer.length >= 4 + buffer.readUInt32LE(0)) {
    const length = buffer.readUInt32LE(0);
    messages.push(JSON.parse(buffer.subarray(4, length + 4).toString()));
    buffer = buffer.subarray(length + 4);
  }
  return { messages, rest: buffer };
}

function lines(buffer: Buffer) {
  const text = buffer.toString();
  const end = text.lastIndexOf("\n");
  return {
    messages: text
      .slice(0, end + 1)
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line)),
    rest: Buffer.from(text.slice(end + 1)),
  };
}

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "oba-agents-"));
  const env = {
    PATH: "/usr/bin:/bin",
    HOME: directory,
    OPENBROWSERAGENT_LOCAL_EXECUTION_CONFIG: join(directory, "config.json"),
  };
  const children: ChildProcessWithoutNullStreams[] = [];
  const host = () => {
    const child = spawn(process.execPath, [BRIDGE], { env });
    children.push(child);
    const next = reader(child, nativeFrames);
    const send = (message: Message) => {
      const payload = Buffer.from(JSON.stringify(message));
      const header = Buffer.alloc(4);
      header.writeUInt32LE(payload.length, 0);
      child.stdin.write(Buffer.concat([header, payload]));
    };
    return { child, next, send };
  };
  const mcp = () => {
    const child = spawn(
      process.execPath,
      [BRIDGE, "mcp", "--agent", "claude-code"],
      { env: { ...env, [AGENT_TOKEN_ENV]: TOKEN } },
    );
    children.push(child);
    const next = reader(child, lines);
    let id = 0;
    const request = async (method: string, params: Message = {}) => {
      const requestId = ++id;
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params })}\n`,
      );
      return next((message) => message.id === requestId, 15000);
    };
    return { child, next, request };
  };
  return {
    directory,
    host,
    mcp,
    async cleanup() {
      children.forEach((child) => child.kill());
      await rm(directory, { recursive: true, force: true });
    },
  };
}

const TOOLS = [
  {
    name: "tabs",
    description: "List tabs",
    inputSchema: { type: "object", properties: {} },
  },
];

test(
  "an agent's MCP server reaches the extension through the browser's relay and keeps the session's stop",
  { skip: process.platform === "win32" },
  async () => {
    const { directory, host, mcp, cleanup } = await fixture();
    try {
      const browser = host();
      browser.send({ type: AGENT_MESSAGE.listen });
      const listening = await browser.next(
        (message) => message.type === AGENT_MESSAGE.listening,
      );
      assert.ok(listening.address);
      assert.equal((await stat(listening.address)).mode & 0o777, 0o600);
      assert.equal((await stat(join(directory, "agents"))).mode & 0o777, 0o700);

      const agent = mcp();
      const initializing = agent.request("initialize", {
        protocolVersion: "2025-06-18",
        clientInfo: { name: "claude-code", version: "2" },
      });
      const open = await browser.next(
        (message) => message.type === AGENT_MESSAGE.open,
      );
      assert.equal(open.token, TOKEN);
      assert.equal(open.agent, "claude-code");
      assert.equal(open.client.name, "claude-code");
      browser.send({
        type: AGENT_MESSAGE.accept,
        connection: open.connection,
        tools: TOOLS,
        instructions: "Use tabs first.",
      });
      const initialized = await initializing;
      assert.equal(initialized.result.instructions, "Use tabs first.");
      assert.deepEqual(initialized.result.capabilities, {
        tools: { listChanged: true },
      });
      assert.deepEqual((await agent.request("tools/list")).result.tools, TOOLS);

      const calling = agent.request("tools/call", {
        name: "tabs",
        arguments: { action: "list" },
      });
      const call = await browser.next(
        (message) => message.type === AGENT_MESSAGE.call,
      );
      assert.equal(call.connection, open.connection);
      assert.deepEqual(call.arguments, { action: "list" });
      browser.send({
        type: AGENT_MESSAGE.result,
        connection: open.connection,
        id: call.id,
        content: [{ type: "text", text: "- tab 1: Fixture" }],
      });
      assert.deepEqual((await calling).result, {
        content: [{ type: "text", text: "- tab 1: Fixture" }],
        isError: false,
      });

      const stopText = "The user stopped you in the browser.";
      browser.send({
        type: AGENT_MESSAGE.close,
        connection: open.connection,
        error: stopText,
      });
      await new Promise((wake) => setTimeout(wake, 300));
      const after = await agent.request("tools/call", { name: "tabs" });
      assert.equal(after.result.isError, true);
      assert.equal(after.result.content[0].text, stopText);
    } finally {
      await cleanup();
    }
  },
);

test(
  "with the browser closed the MCP server starts from the cached tool list and says what to do",
  { skip: process.platform === "win32" },
  async () => {
    const { directory, mcp, cleanup } = await fixture();
    try {
      await mkdir(join(directory, "agents"), { recursive: true, mode: 0o700 });
      await writeFile(
        join(directory, "agents", "tools-claude-code.json"),
        JSON.stringify({ tools: TOOLS, instructions: "Cached rules." }),
      );
      const agent = mcp();
      const initialized = await agent.request("initialize", {});
      assert.equal(initialized.result.instructions, "Cached rules.");
      assert.deepEqual((await agent.request("tools/list")).result.tools, TOOLS);
      const call = await agent.request("tools/call", { name: "tabs" });
      assert.equal(call.result.isError, true);
      assert.match(call.result.content[0].text, /not connected/);
    } finally {
      await cleanup();
    }
  },
);

test(
  "a rejected token reaches the agent as the reason",
  { skip: process.platform === "win32" },
  async () => {
    const { host, mcp, cleanup } = await fixture();
    try {
      const browser = host();
      browser.send({ type: AGENT_MESSAGE.listen });
      await browser.next((message) => message.type === AGENT_MESSAGE.listening);
      const agent = mcp();
      const initializing = agent.request("initialize", {});
      const open = await browser.next(
        (message) => message.type === AGENT_MESSAGE.open,
      );
      const reason = "Turn this agent on in OpenBrowserAgent.";
      browser.send({
        type: AGENT_MESSAGE.reject,
        connection: open.connection,
        error: reason,
      });
      await initializing;
      const calling = agent.request("tools/call", { name: "tabs" });
      const retry = await browser.next(
        (message) => message.type === AGENT_MESSAGE.open,
      );
      browser.send({
        type: AGENT_MESSAGE.reject,
        connection: retry.connection,
        error: reason,
      });
      const call = await calling;
      assert.equal(call.result.content[0].text, reason);
    } finally {
      await cleanup();
    }
  },
);
