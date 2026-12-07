import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  RETIRED_ASK_AGENT,
  DEFAULT_AGENT,
  createAgentDraft,
  normalizeAgents,
} from "../src/shared/agents";
import { DEFAULT_PREFERENCES } from "../src/shared/default-preferences";
import { normalizeMcpServers } from "../src/shared/mcp";
import { keepStoredForm } from "../src/shared/stored-form";
import { storage } from "../src/shared/storage";
import { TOOL_NAME } from "../src/shared/tool-names";
import type { Agent, McpServerConfig } from "../src/shared/types";
import {
  BUILTIN_TOOLS,
  createToolSet,
  readingTool,
} from "../src/background/tools/registry";
import { runBackgroundChat } from "../src/background/sub-agent-run";
import * as sessions from "../src/background/stream-sessions";
import type { ToolSetup } from "../src/background/tools/types";
import { installPiRuntimeBrowser } from "./pi-runtime-helpers";
import { providerFixture, reply } from "./provider-fixtures";

installPiRuntimeBrowser();

const ALL_GROUPS_AGENT: Agent = {
  ...createAgentDraft("All"),
  id: "all",
  toolGroups: [
    "pages",
    "browser",
    "web",
    "images",
    "skills",
    "history",
    "subAgents",
    "mcp",
    "mcpServers",
    "localExecution",
    "devtools",
    "tasks",
  ],
};

const MCP_SERVER = normalizeMcpServers([
  {
    id: "notes",
    name: "Notes",
    url: "https://mcp.test",
    enabled: true,
    testedAt: 1,
    tools: [
      { name: "search", enabled: true, readOnlyHint: true },
      { name: "write", enabled: true },
    ],
  },
]) as McpServerConfig[];

function setup(readOnly?: boolean, agent = ALL_GROUPS_AGENT): ToolSetup {
  return {
    agent,
    mcpServers: MCP_SERVER,
    preferences: DEFAULT_PREFERENCES,
    providers: {},
    depth: 0,
    workspace: { agentId: agent.id, files: [], createdAt: 0, updatedAt: 0 },
    unattended:
      readOnly === undefined
        ? undefined
        : { readOnly, needsUser: () => {}, report: () => {} },
  };
}

const names = (toolSet: ReturnType<typeof createToolSet>) =>
  toolSet.declared().map((tool) => tool.name);

test("every tool declares what its calls change", () => {
  for (const tool of BUILTIN_TOOLS)
    assert.ok(tool.effects, `${tool.name} declares effects`);
});

test("a read-only run does not see acting tools or acting actions", async () => {
  const toolSet = createToolSet(setup(true));
  const offered = names(toolSet);
  for (const acting of [
    TOOL_NAME.act,
    TOOL_NAME.editPage,
    TOOL_NAME.downloads,
    TOOL_NAME.runScript,
    TOOL_NAME.localCommand,
    TOOL_NAME.skills,
    TOOL_NAME.mcpServers,
    TOOL_NAME.tasks,
    "mcp__Notes__write",
  ])
    assert.ok(!offered.includes(acting), `${acting} is not offered`);
  for (const reading of [
    TOOL_NAME.read,
    TOOL_NAME.snapshot,
    TOOL_NAME.find,
    TOOL_NAME.extract,
    TOOL_NAME.screenshot,
    TOOL_NAME.webSearch,
    TOOL_NAME.tabs,
    TOOL_NAME.taskResult,
    "mcp__Notes__search",
  ])
    assert.ok(offered.includes(reading), `${reading} is offered`);
  const tabs = toolSet.base().find((tool) => tool.name === TOOL_NAME.tabs)!;
  const actions = (
    tabs.parameters.properties as Record<string, { enum: string[] }>
  ).action.enum;
  assert.deepEqual(actions, ["list", "open"]);
  const refused = await tabs.execute(
    { action: "close", tabIds: [1] },
    {} as never,
  );
  assert.equal(refused.isError, true);
});

test("an agent that may act gets its acting tools, still within its groups", () => {
  const acting = names(createToolSet(setup(false)));
  assert.ok(acting.includes(TOOL_NAME.act));
  assert.ok(acting.includes("mcp__Notes__write"));
  const ask = names(createToolSet(setup(false, RETIRED_ASK_AGENT)));
  assert.ok(!ask.includes(TOOL_NAME.act));
  const chat = names(createToolSet(setup(undefined)));
  assert.ok(chat.includes(TOOL_NAME.act));
  assert.ok(chat.includes(TOOL_NAME.tasks));
  assert.ok(!chat.includes(TOOL_NAME.taskResult));
});

test("a tool whose actions all act is dropped; one that only reads is kept as is", () => {
  const read = BUILTIN_TOOLS.find((tool) => tool.name === TOOL_NAME.read)!;
  assert.equal(readingTool(read), read);
  const act = BUILTIN_TOOLS.find((tool) => tool.name === TOOL_NAME.act)!;
  assert.equal(readingTool(act), undefined);
  const image = BUILTIN_TOOLS.find(
    (tool) => tool.name === TOOL_NAME.generateImage,
  )!;
  assert.equal(readingTool(image), undefined);
});

test("MCP tools read only when the server says so (readOnlyHint)", () => {
  const [server] = MCP_SERVER;
  assert.equal(server.tools?.[0].readOnlyHint, true);
  assert.equal(server.tools?.[1].readOnlyHint, undefined);
});

function readAgentIn020(agent: Agent) {
  return {
    ...agent,
    name: agent.name.trim() || "Browse",
    prompt: typeof agent.prompt === "string" ? agent.prompt : "",
    workspace: agent.workspace !== false,
    createdAt: agent.createdAt || 0,
    updatedAt: agent.updatedAt || agent.createdAt || 0,
  };
}

test("agents the last release stored with Act on its own load as they were and a save keeps the field", () => {
  const stored = [
    { ...createAgentDraft("Buyer"), id: "buyer", actUnattended: true },
    { ...createAgentDraft("Reader"), id: "reader", actUnattended: false },
  ] as unknown as Agent[];
  const agents = normalizeAgents(stored);
  assert.deepEqual(keepStoredForm(stored, agents, agents), stored);
  const buyer = agents.find((agent) => agent.id === "buyer")!;
  const edited = keepStoredForm(stored, agents, [
    { ...buyer, prompt: "x" },
    agents.find((agent) => agent.id === "reader")!,
  ]) as Array<Agent & { actUnattended?: boolean }>;
  assert.equal(edited[0].prompt, "x");
  assert.equal(edited[0].actUnattended, true);
  assert.equal("actUnattended" in createAgentDraft("New"), false);
  assert.equal("actUnattended" in DEFAULT_AGENT, false);
});

test("an agent stored by an older version keeps what it stored through a 0.2.0 read and save", () => {
  const saved = createAgentDraft("Buyer");
  const old = readAgentIn020(saved);
  const edited = keepStoredForm([saved], [old], [{ ...old, prompt: "x" }]);
  assert.equal((edited as Agent[])[0].prompt, "x");
});

async function offeredInTaskRun(agent: Agent, readOnly: boolean) {
  const fixture = await providerFixture((request, response) =>
    reply(response, request.protocol, { text: "done" }),
  );
  mock.method(storage.provider, "get", async () => ({
    fx: {
      type: "openai",
      apiKey: "",
      baseUrl: `${fixture.baseUrl}/v1`,
      models: [{ id: "fixture", name: "fixture" }],
    },
  }));
  mock.method(storage.agents, "get", async () => [agent]);
  try {
    const run = await runBackgroundChat({
      agent,
      content: "check",
      title: "t",
      link: { kind: "normal", taskId: "task" },
      depth: 0,
      unattended: { readOnly, needsUser: () => {}, report: () => {} },
      onStart: () => {},
    });
    sessions.abortSession(run.chatId);
    const { body } = fixture.requests[0];
    const tools = (body.tools || []).map(
      (tool: { function?: { name: string }; name?: string }) =>
        tool.function?.name || tool.name,
    ) as string[];
    return Object.assign(tools, { user: JSON.stringify(body.messages.at(-1)) });
  } finally {
    mock.restoreAll();
    await fixture.close();
  }
}

test("a task run offers its agent's acting tools unless the task only looks", async () => {
  for (const agent of [ALL_GROUPS_AGENT, DEFAULT_AGENT]) {
    const acting = await offeredInTaskRun(agent, false);
    assert.ok(acting.includes(TOOL_NAME.read), agent.id);
    assert.ok(acting.includes(TOOL_NAME.act), agent.id);
    assert.ok(acting.includes(TOOL_NAME.taskResult), agent.id);
    assert.match(acting.user, /<current_time>\w+day \d{4}-\d\d-\d\dT/);
    const looking = await offeredInTaskRun(agent, true);
    assert.ok(looking.includes(TOOL_NAME.read), agent.id);
    assert.ok(looking.includes(TOOL_NAME.taskResult), agent.id);
    assert.ok(!looking.includes(TOOL_NAME.act), agent.id);
  }
});
