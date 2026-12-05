import assert from "node:assert/strict";
import { test } from "node:test";
import { runPiAgent } from "../src/background/pi-runtime";
import { createToolSet } from "../src/background/tools/registry";
import type { ChatMessage } from "../src/shared/types";
import { installPiRuntimeBrowser, setupPiRuntime } from "./pi-runtime-helpers";
import { DEFAULT_PREFERENCES } from "../src/shared/default-preferences";
import { MIN_WORKING_BUDGET_TOKENS } from "../src/shared/config";
import { NOTES_TOOL, notesServer } from "./mcp-tools-fixture";
import { providerFixture, reply } from "./provider-fixtures";

installPiRuntimeBrowser();

type Body = {
  tools?: Array<{ name?: string; function?: { name: string } }>;
  messages?: Array<{ role: string; content: unknown }>;
};
const toolNames = (body: Body) =>
  (body.tools || []).map((tool) => tool.name || tool.function?.name);

async function loadingTurn(
  provider: "anthropic" | "openai",
  options: { rejectInline?: boolean; history?: ChatMessage[] } = {},
) {
  const fixture = await providerFixture((request, response, requests) => {
    if (
      options.rejectInline &&
      JSON.stringify(request.body).includes("tool_addition")
    ) {
      response.writeHead(400, { "Content-Type": "application/json" }).end(
        JSON.stringify({
          type: "error",
          error: {
            type: "invalid_request_error",
            message:
              "tool_addition/tool_removal is not supported on this model",
          },
        }),
      );
      return;
    }
    const answered = requests.filter(
      (item) => !JSON.stringify(item.body).includes("not supported"),
    ).length;
    reply(
      response,
      request.protocol,
      options.history
        ? { text: "Done" }
        : answered === 1
          ? {
              calls: [
                {
                  id: "load",
                  name: "toolSearch",
                  args: { names: [NOTES_TOOL(1)] },
                },
              ],
            }
          : answered === 2
            ? {
                calls: [{ id: "list", name: "tabs", args: { action: "list" } }],
              }
            : { text: "Done" },
    );
  });
  const run = setupPiRuntime(fixture.baseUrl, provider);
  run.options.maxToolSteps = 5;
  run.options.setup.mcpServers = [notesServer()];
  if (options.history) run.options.messages = options.history;
  try {
    await runPiAgent(run.options);
    return fixture.requests.map((request) => request.body as Body);
  } finally {
    run.close();
    await fixture.close();
  }
}

test("Anthropic: a loaded tool keeps the tool list and declares it after the prefix", async () => {
  const bodies = await loadingTurn("anthropic");
  assert.equal(bodies.length, 3);
  assert.deepEqual(toolNames(bodies[2]), toolNames(bodies[0]));
  assert.ok(!toolNames(bodies[0]).includes(NOTES_TOOL(1)));
  const unmarked = (value: unknown) =>
    JSON.stringify(value).replace(/,"cache_control":\{[^}]*\}/g, "");
  assert.equal(unmarked(bodies[2].tools), unmarked(bodies[0].tools));
  assert.equal(
    unmarked((bodies[2] as { system?: unknown }).system),
    unmarked((bodies[0] as { system?: unknown }).system),
  );
  assert.equal(
    unmarked(bodies[2].messages?.[0]),
    unmarked(bodies[0].messages?.[0]),
  );
  assert.match(
    JSON.stringify(bodies[2].messages),
    /"tool_addition".*"name":"mcp__Notes__note_1"/,
  );
});

test("Anthropic models without inline tools fall back to a longer tool list", async () => {
  const bodies = await loadingTurn("anthropic", { rejectInline: true });
  const last = bodies.at(-1)!;
  assert.ok(toolNames(last).includes(NOTES_TOOL(1)));
  assert.ok(!JSON.stringify(last).includes("tool_addition"));
});

test("a tool loaded in an earlier turn stays loaded for the chat", async () => {
  const openai = await loadingTurn("openai");
  assert.deepEqual(toolNames(openai[2]), [
    ...toolNames(openai[0]),
    NOTES_TOOL(1),
  ]);
  const history: ChatMessage[] = [
    { id: "u1", role: "user", content: "Remember this", createdAt: 1 },
    {
      id: "a1",
      role: "assistant",
      content: "Noted.",
      createdAt: 2,
      parts: [
        {
          id: "p1",
          type: "tool-toolSearch",
          toolName: "toolSearch",
          output: { loaded: [NOTES_TOOL(1)] },
        },
      ],
    },
    { id: "u2", role: "user", content: "And now?", createdAt: 3 },
  ];
  const [next] = await loadingTurn("openai", { history });
  assert.ok(toolNames(next).includes(NOTES_TOOL(1)));
  const used: ChatMessage[] = [
    ...history.slice(0, 1),
    {
      id: "a2",
      role: "assistant",
      content: "Looked.",
      createdAt: 2,
      parts: [
        {
          id: "p2",
          type: `tool-${NOTES_TOOL(7)}`,
          toolName: NOTES_TOOL(7),
          output: { text: "ok" },
        },
      ],
    },
    history[2],
  ];
  const [afterUse] = await loadingTurn("openai", { history: used });
  assert.ok(toolNames(afterUse).includes(NOTES_TOOL(7)));
  assert.ok(!toolNames(afterUse).includes(NOTES_TOOL(8)));
  const [anthropic] = await loadingTurn("anthropic", { history });
  assert.ok(!toolNames(anthropic).includes(NOTES_TOOL(1)));
  assert.match(JSON.stringify(anthropic.messages), /"tool_addition"/);
});

function toolSetFor(
  servers: ReturnType<typeof notesServer>[],
  loaded: string[] = [],
  overrides: Record<string, unknown> = {},
) {
  const setup = setupPiRuntime("http://127.0.0.1:9", "openai");
  setup.close();
  return createToolSet(
    { ...setup.options.setup, mcpServers: servers, ...overrides } as never,
    loaded,
  );
}

test("toolSearch honours names and query together and matches any script", async () => {
  const toolSet = toolSetFor([notesServer(21, "搜索笔记内容")]);
  const toolSearch = toolSet.find("toolSearch")!;
  const loaded = async (input: Record<string, unknown>) =>
    (await toolSearch.execute(input, {} as never)).details?.loaded;
  assert.deepEqual(await loaded({ names: [NOTES_TOOL(5)], query: "笔记" }), [
    NOTES_TOOL(1),
    NOTES_TOOL(5),
  ]);
});

test("toolSearch lists only tools not loaded yet and says what each load did", async () => {
  const toolSet = toolSetFor([notesServer()], [NOTES_TOOL(1)]);
  const toolSearch = toolSet.find("toolSearch")!;
  assert.doesNotMatch(toolSearch.description, /mcp__Notes__note_1:/);
  assert.match(toolSearch.description, /- mcp__Notes__note_2:/);
  assert.ok(toolSet.declared().some((tool) => tool.name === NOTES_TOOL(1)));

  const result = await toolSearch.execute(
    { names: [NOTES_TOOL(1), NOTES_TOOL(2), "tabs", "nope"] },
    {} as never,
  );
  assert.equal(result.isError, undefined);
  assert.deepEqual(result.details, {
    loaded: [NOTES_TOOL(1), NOTES_TOOL(2)],
    newlyLoaded: [NOTES_TOOL(2)],
    alreadyAvailable: ["tabs", NOTES_TOOL(1)],
    notFound: ["nope"],
  });
  assert.equal(
    result.text,
    `Newly loaded: ${NOTES_TOOL(2)}. Already available: tabs, ${NOTES_TOOL(1)}. Not found: nope. Call tools directly by these exact names.`,
  );

  const again = await toolSearch.execute(
    { names: [NOTES_TOOL(2)] },
    {} as never,
  );
  assert.deepEqual(again.details?.newlyLoaded, []);
  assert.deepEqual(again.details?.alreadyAvailable, [NOTES_TOOL(2)]);
});

test("every built-in tool an agent may use is declared from the first step, with no toolSearch", () => {
  const toolSet = toolSetFor([]);
  assert.deepEqual(
    toolSet.declared().map((tool) => tool.name),
    [
      "tabs",
      "snapshot",
      "find",
      "read",
      "extract",
      "act",
      "editPage",
      "webSearch",
      "screenshot",
      "ask",
      "downloads",
      "skills",
      "runCode",
      "subAgent",
      "mcpServers",
      "localCommand",
      "localBridges",
      "tasks",
    ],
  );
  assert.deepEqual(toolSet.onDemand, []);
});

test("a few small MCP tools are declared directly; many, or large ones, wait behind toolSearch", () => {
  const few = toolSetFor([notesServer(5)]);
  assert.ok(few.declared().some((tool) => tool.name === NOTES_TOOL(3)));
  assert.ok(!few.find("toolSearch"));

  const many = toolSetFor([notesServer(21)]);
  assert.ok(many.find("toolSearch"));
  assert.ok(!many.declared().some((tool) => tool.name === NOTES_TOOL(3)));
  assert.equal(many.onDemand.length, 21);

  const large = notesServer(3);
  large.tools![0].description = "long description ".repeat(6_000);
  const heavy = toolSetFor([large]);
  assert.ok(heavy.find("toolSearch"));
  assert.ok(!heavy.declared().some((tool) => tool.name === NOTES_TOOL(1)));
});

test("the count is exactly the limit: 20 MCP tools are declared, 21 wait", () => {
  assert.ok(!toolSetFor([notesServer(20)]).find("toolSearch"));
  assert.ok(toolSetFor([notesServer(21)]).find("toolSearch"));
});

test("the size rule follows the working context setting", () => {
  const medium = notesServer(8, "x".repeat(12_000));
  const preferences = (workingBudgetTokens: number) => ({
    preferences: { ...DEFAULT_PREFERENCES, workingBudgetTokens },
  });
  assert.ok(!toolSetFor([medium], [], preferences(200_000)).find("toolSearch"));
  assert.ok(
    toolSetFor([medium], [], preferences(MIN_WORKING_BUDGET_TOKENS)).find(
      "toolSearch",
    ),
  );
});

test("a read-only run counts only the MCP tools it may use", () => {
  const server = notesServer(30, "Search the notes", 10);
  const readOnly = {
    unattended: { readOnly: true, needsUser() {}, report() {} },
  };
  const narrowed = toolSetFor([server], [], readOnly);
  assert.ok(!narrowed.find("toolSearch"));
  assert.equal(
    narrowed.declared().filter((tool) => tool.name.startsWith("mcp__")).length,
    10,
  );
  assert.ok(toolSetFor([server]).find("toolSearch"));
});

test("a chat that loaded a built-in tool under the old rule keeps it, declared once", () => {
  const toolSet = toolSetFor([], ["runCode", "downloads"]);
  const names = toolSet.declared().map((tool) => tool.name);
  assert.equal(names.filter((name) => name === "runCode").length, 1);
  assert.equal(names.filter((name) => name === "downloads").length, 1);
  assert.ok(!names.includes("toolSearch"));
});
