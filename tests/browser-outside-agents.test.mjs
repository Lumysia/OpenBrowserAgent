import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn, spawnSync } from "node:child_process";
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { localAgentsEnUS } from "../src/shared/locales/local-agents/en-US.ts";
import { HOST_NAME } from "../packages/local-execution-bridge/bin/install-support.mjs";
import {
  AGENT_MCP_SERVER_NAME,
  AGENT_TOKEN_ENV,
} from "../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";
import {
  BROWSER_TEST_TIMEOUT,
  servePages,
  startExtension,
} from "./browser-harness.mjs";
import { poll } from "./chromium.mjs";

const FIXTURE = `<!doctype html><title>Counter fixture</title>
<main><h1>Counter</h1><p id="count">Clicked 0</p>
<button onclick="this.previousElementSibling.textContent = 'Clicked ' + (++window.n || (window.n = 1))">Count</button></main>`;

const FAKE_CLAUDE = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "9.9.9 (Claude Code)"; exit 0; fi
printf '%s\\n' "$*" >> "$FAKE_AGENT_LOG"
`;

function mcpClient(command, env, cwd) {
  const child = spawn(command, ["mcp", "--agent", "claude-code"], {
    env: { PATH: process.env.PATH, ...env },
    cwd,
  });
  let buffer = "";
  const messages = [];
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    messages.push(...lines.filter(Boolean).map((line) => JSON.parse(line)));
  });
  let id = 0;
  const next = (match) =>
    poll(() => {
      const index = messages.findIndex(match);
      return index >= 0 ? messages.splice(index, 1)[0] : undefined;
    }, 30000);
  return {
    child,
    next,
    async request(method, params = {}) {
      const requestId = ++id;
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params })}\n`,
      );
      return (await next((message) => message.id === requestId)).result;
    },
    notify(method, params = {}) {
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`,
      );
    },
  };
}

const textOf = (result) =>
  result.content
    .filter((item) => item.type === "text")
    .map((item) => item.text)
    .join("\n");

const clickButton = (page, label, scope = "body") =>
  page.call(
    ({ label, scope }) => {
      const button = [...document.querySelectorAll(`${scope} button`)].find(
        (item) =>
          (item.textContent.trim() === label ||
            item.getAttribute("aria-label") === label) &&
          item.getAttribute("aria-disabled") !== "true" &&
          !item.disabled,
      );
      button?.click();
      return !!button;
    },
    { label, scope },
  );

test(
  "a local agent connects from settings and drives the browser through MCP",
  { timeout: BROWSER_TEST_TIMEOUT * 2, skip: process.platform !== "linux" },
  async () => {
    const home = await mkdtemp(join(tmpdir(), "oba-outside-"));
    const bin = join(home, "bin");
    const log = join(home, "agent.log");
    await mkdir(bin);
    await writeFile(join(bin, "claude"), FAKE_CLAUDE);
    await chmod(join(bin, "claude"), 0o755);
    const saved = { PATH: process.env.PATH, log: process.env.FAKE_AGENT_LOG };
    process.env.PATH = `${bin}:${process.env.PATH}`;
    process.env.FAKE_AGENT_LOG = log;
    const session = await startExtension({
      handle: (request, response) =>
        servePages({ "/counter": FIXTURE }, request, response),
    });
    process.env.PATH = saved.PATH;
    const { browser, extensionUrl, url } = session;
    let agent;
    try {
      const paths = {
        config: join(home, "oba", "config.json"),
        bridge: join(home, "oba", "bridge.mjs"),
        wrapper: join(home, "oba", "wrapper"),
      };
      const manifest = join(home, `${HOST_NAME}.json`);
      const installed = spawnSync(
        process.execPath,
        [
          resolve("packages/local-execution-bridge/bin/cli.mjs"),
          "install",
          "--browser",
          "chromium",
          "--extension-id",
          browser.id,
          "--config",
          paths.config,
          "--bridge",
          paths.bridge,
          "--wrapper",
          paths.wrapper,
          "--manifest",
          manifest,
        ],
        { encoding: "utf8", env: { PATH: process.env.PATH, HOME: home } },
      );
      assert.equal(installed.status, 0, installed.stderr);
      const hosts = join(browser.profile, "NativeMessagingHosts");
      await mkdir(hosts, { recursive: true });
      await copyFile(manifest, join(hosts, basename(manifest)));

      const page = await browser.open(
        extensionUrl(`options.html${OPTIONS_HASH.localAgents}`),
      );
      await poll(() => clickButton(page, localAgentsEnUS.connect));
      const preview = await poll(() =>
        page.call(() => {
          const text = document.querySelector(
            ".confirm-popover code",
          )?.textContent;
          return text?.includes(" mcp ") ? text : undefined;
        }),
      );
      assert.match(
        preview,
        new RegExp(
          ` mcp add --scope user ${AGENT_MCP_SERVER_NAME} -e ${AGENT_TOKEN_ENV}=•+ -- `,
        ),
      );
      assert.ok(
        await clickButton(page, localAgentsEnUS.connect, ".confirm-popover"),
      );
      const [entry] = await poll(async () => {
        const stored = await page.call(
          async (key) => (await chrome.storage.local.get(key))[key],
          STORAGE_KEYS.outsideAgents,
        );
        return stored?.length ? stored : null;
      });
      assert.equal(entry.id, "claude-code");
      assert.equal(entry.access, "act");
      assert.equal(entry.scripts, false);
      const calls = (await readFile(log, "utf8")).trim().split("\n");
      assert.deepEqual(calls, [
        `mcp remove --scope user ${AGENT_MCP_SERVER_NAME}`,
        `mcp add --scope user ${AGENT_MCP_SERVER_NAME} -e ${AGENT_TOKEN_ENV}=${entry.token} -- ${paths.wrapper} mcp --agent claude-code`,
      ]);
      const cache = JSON.parse(
        await readFile(
          join(home, "oba", "agents", "tools-claude-code.json"),
          "utf8",
        ),
      );
      assert.ok(cache.tools.some((tool) => tool.name === "act"));

      const project = join(home, "my-project");
      await mkdir(project);
      agent = mcpClient(
        paths.wrapper,
        { [AGENT_TOKEN_ENV]: entry.token },
        project,
      );
      const initialized = await agent.request("initialize", {
        protocolVersion: "2025-06-18",
        clientInfo: { name: "fake-agent", version: "1" },
        capabilities: {},
      });
      agent.notify("notifications/initialized");
      assert.match(initialized.instructions, /the user's own browser/);
      const names = (await agent.request("tools/list")).tools.map(
        (tool) => tool.name,
      );
      for (const name of [
        "tabs",
        "snapshot",
        "find",
        "read",
        "act",
        "screenshot",
      ])
        assert.ok(names.includes(name), name);
      for (const name of [
        "extract",
        "localCommand",
        "runScript",
        "ask",
        "toolSearch",
      ])
        assert.ok(!names.includes(name), name);

      const opened = await agent.request("tools/call", {
        name: "tabs",
        arguments: { action: "open", url: url("/counter") },
      });
      assert.equal(opened.isError, false, textOf(opened));
      const snapshot = textOf(
        await agent.request("tools/call", { name: "snapshot", arguments: {} }),
      );
      const ref = snapshot.match(
        /(e\d+)[^\n]*button "Count"|button "Count"[^\n]*\b(e\d+)/,
      );
      assert.ok(ref, snapshot);
      const acted = await agent.request("tools/call", {
        name: "act",
        arguments: { steps: [{ action: "click", ref: ref[1] || ref[2] }] },
      });
      assert.equal(acted.isError, false, textOf(acted));
      const found = textOf(
        await agent.request("tools/call", {
          name: "find",
          arguments: { query: "Clicked 1" },
        }),
      );
      assert.match(found, /Clicked 1/);

      const chat = await poll(async () => {
        const chats = await page.call(
          async (key) => (await chrome.storage.local.get(key))[key],
          STORAGE_KEYS.chats,
        );
        return chats?.find((item) => item.kind === "outside");
      });
      assert.equal(chat.title, "Claude Code · my-project");
      const groups = await page.call(() =>
        chrome.tabGroups
          .query({})
          .then((items) => items.map((item) => item.title)),
      );
      assert.ok(groups.includes(chat.title), JSON.stringify(groups));

      await page.call(async (key) => {
        const [item] = (await chrome.storage.local.get(key))[key];
        await chrome.storage.local.set({
          [key]: [{ ...item, access: "read" }],
        });
      }, STORAGE_KEYS.outsideAgents);
      await agent.next(
        (message) => message.method === "notifications/tools/list_changed",
      );
      const readOnly = (await agent.request("tools/list")).tools.map(
        (tool) => tool.name,
      );
      assert.ok(!readOnly.includes("act"));
      assert.ok(readOnly.includes("snapshot"));

      await page.call(
        (chatId) =>
          chrome.runtime.sendMessage({
            type: "ai-stream.abort-chats",
            chatIds: [chatId],
          }),
        chat.id,
      );
      const stopped = await poll(async () => {
        const result = await agent.request("tools/call", {
          name: "snapshot",
          arguments: {},
        });
        return result.isError && /stopped you/.test(textOf(result))
          ? result
          : undefined;
      });
      assert.ok(stopped);

      await page.call(() => location.reload());
      await poll(() => clickButton(page, "Claude Code"));
      await poll(() => clickButton(page, localAgentsEnUS.disconnect));
      await poll(() => clickButton(page, "Confirm"));
      await poll(async () => {
        const stored = await page.call(
          async (key) => (await chrome.storage.local.get(key))[key],
          STORAGE_KEYS.outsideAgents,
        );
        return stored && !stored.length;
      });
      assert.match(
        await readFile(log, "utf8"),
        new RegExp(`mcp remove --scope user ${AGENT_MCP_SERVER_NAME}\\n$`),
      );
    } finally {
      agent?.child.kill();
      process.env.FAKE_AGENT_LOG = saved.log;
      await session.close();
      await rm(home, { recursive: true, force: true });
    }
  },
);
