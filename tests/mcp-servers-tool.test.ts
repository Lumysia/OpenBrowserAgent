import assert from "node:assert/strict";
import { test } from "node:test";
import {
  executeMcpTool,
  runMcpServersAction,
} from "../src/background/mcp-tools";
import { mcpToolDefinitions } from "../src/background/tools/mcp";
import { storage } from "../src/shared/storage";
import type { McpServerConfig } from "../src/shared/mcp";
import { installChrome } from "./fake-chrome";

const bigSchema = (extra: string) => ({
  type: "object",
  properties: Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => [
      `field${index}`,
      { type: "string", description: `${extra} ${"detail ".repeat(40)}` },
    ]),
  ),
  required: ["field0"],
});

const server: McpServerConfig = {
  id: "s1",
  name: "Search",
  url: "https://mcp.example.test/",
  enabled: true,
  omitOrigin: false,
  testedAt: 5,
  headers: { Authorization: "secret" },
  tools: [
    {
      name: "search",
      description: `Search the web.\nSecond line that is long ${"x ".repeat(100)}`,
      inputSchema: bigSchema("a"),
      readOnlyHint: true,
      enabled: true,
    },
    {
      name: "fetch",
      description: "Fetch a page.",
      inputSchema: bigSchema("b"),
      enabled: true,
    },
  ],
  createdAt: 1,
  updatedAt: 1,
};

test("the server list shows tool names and one line each, and one tool's schema on request", async () => {
  installChrome();
  await storage.mcpServers.replace([server]);
  const listed = (await runMcpServersAction({ action: "list" })) as {
    servers: Array<{
      tools: Array<Record<string, unknown>>;
      headerNames: string[];
    }>;
  };
  assert.ok(
    JSON.stringify(listed).length < 1500,
    String(JSON.stringify(listed).length),
  );
  assert.doesNotMatch(JSON.stringify(listed), /inputSchema|field0|secret/);
  const [search, fetch] = listed.servers[0].tools;
  assert.equal(search.name, "search");
  assert.equal(search.readOnly, true);
  assert.match(String(search.description), /^Search the web\.$/);
  assert.equal(fetch.description, "Fetch a page.");
  assert.deepEqual(listed.servers[0].headerNames, ["Authorization"]);

  const detail = (await runMcpServersAction({
    action: "list",
    tool: "search",
  })) as Record<string, any>;
  assert.equal(detail.success, true);
  assert.equal(detail.serverName, "Search");
  assert.equal(detail.tool.inputSchema.required[0], "field0");
  assert.match(detail.tool.description, /Second line/);

  const missing = (await runMcpServersAction({
    action: "list",
    tool: "nope",
  })) as Record<string, unknown>;
  assert.equal(missing.success, false);
  await storage.mcpServers.replace([
    server,
    { ...server, id: "s2", name: "Other" },
  ]);
  const clash = (await runMcpServersAction({
    action: "list",
    tool: "search",
  })) as Record<string, unknown>;
  assert.match(String(clash.error), /pass serverId/);
  const scoped = (await runMcpServersAction({
    action: "list",
    tool: "search",
    serverId: "s2",
  })) as Record<string, any>;
  assert.equal(scoped.serverName, "Other");
});

test("an MCP tool's result is shown as readable text with its sources, not as escaped JSON", async () => {
  installChrome();
  await storage.mcpServers.replace([server]);
  const results = [
    { title: "One", url: "https://one.example/", text: "Line a.\nLine b." },
    { title: "Two", url: "https://two.example/", text: "Second." },
  ];
  const fetchMock = async (_url: unknown, init?: RequestInit) => {
    const request = JSON.parse(String(init?.body ?? "{}"));
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    if (request.method === "initialize")
      return Response.json({
        jsonrpc: "2.0",
        id: request.id,
        result: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          serverInfo: { name: "x", version: "1" },
        },
      });
    if (request.method === "tools/call")
      return Response.json({
        jsonrpc: "2.0",
        id: request.id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ results }) }],
        },
      });
    return new Response(null, { status: 202 });
  };
  const original = globalThis.fetch;
  globalThis.fetch = fetchMock as typeof fetch;
  try {
    const [definition] = mcpToolDefinitions([server]);
    const outcome = await definition.execute({ query: "q" }, {
      run: {},
      toolCallId: "c",
      progress() {},
    } as never);
    assert.equal(outcome.isError, false);
    assert.match(
      outcome.text,
      /^results:\n {2}- \[One\]\(https:\/\/one\.example\/\)\n {4}text:\n {6}Line a\./,
    );
    assert.doesNotMatch(outcome.text, /\\n|\\"|"results"/);
    assert.deepEqual(
      outcome.sources?.map((source) => [source.title, source.url]),
      [
        ["One", "https://one.example/"],
        ["Two", "https://two.example/"],
      ],
    );
    assert.equal(
      (outcome.details?.result as { content: unknown[] }).content.length,
      1,
    );
    const failed = await executeMcpTool("mcp__nothing__none", {});
    assert.equal(failed.success, false);
  } finally {
    globalThis.fetch = original;
  }
});

test("a failed MCP tool call on a site the browser has open points to read", async () => {
  installChrome();
  await storage.mcpServers.replace([server]);
  const tabs: Array<{ url: string }> = [{ url: "https://www.shop.example/" }];
  Object.assign(chrome, { tabs: { query: async () => tabs } });
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const request = JSON.parse(String(init?.body ?? "{}"));
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    if (request.method === "initialize")
      return Response.json({
        jsonrpc: "2.0",
        id: request.id,
        result: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          serverInfo: { name: "x", version: "1" },
        },
      });
    if (request.method === "tools/call")
      return Response.json({
        jsonrpc: "2.0",
        id: request.id,
        result: {
          isError: true,
          content: [{ type: "text", text: "fetch failed" }],
        },
      });
    return new Response(null, { status: 202 });
  }) as typeof fetch;
  try {
    const [definition] = mcpToolDefinitions([server]);
    const call = (url: string) =>
      definition.execute({ urls: [url] }, {
        run: {},
        toolCallId: "c",
        progress() {},
      } as never);
    const failed = await call("https://item.shop.example/item.htm?id=1");
    assert.equal(failed.isError, true);
    assert.match(
      failed.text,
      /^fetch failed\nThe browser has item\.shop\.example open/,
    );
    assert.match(
      failed.text,
      /use read with its URL: it fetches with the browser's own cookies/,
    );
    const elsewhere = await call("https://other.example/page");
    assert.equal(elsewhere.text, "fetch failed");
    tabs.length = 0;
    assert.equal(
      (await call("https://item.shop.example/")).text,
      "fetch failed",
    );
  } finally {
    globalThis.fetch = original;
  }
});
