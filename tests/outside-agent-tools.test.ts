import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PREFERENCES } from "../src/shared/default-preferences";
import {
  normalizeOutsideAgents,
  OUTSIDE_AGENT_TOOLS,
  type OutsideAgent,
} from "../src/shared/outside-agents";
import { TOOL_NAME } from "../src/shared/tool-names";
import {
  mcpTool,
  outsideInstructions,
  outsideToolSetup,
  outsideTools,
} from "../src/background/outside-agents/tools";
import { createSystemPrompt } from "../src/background/system-prompt";
import { DEFAULT_AGENT } from "../src/shared/agents";

const entry: OutsideAgent = {
  id: "claude-code",
  name: "Claude Code",
  token: "ab".repeat(32),
  access: "act",
  scripts: false,
  connectedAt: 1,
};

const tools = (agent: OutsideAgent) =>
  outsideTools(
    outsideToolSetup(agent, DEFAULT_PREFERENCES, { providers: {} } as never),
  );

test("local agents get only the listed browser tools, never OBA's own model, panel or data tools", () => {
  const names = tools(entry).map((tool) => tool.name);
  for (const name of names)
    assert.ok(OUTSIDE_AGENT_TOOLS.includes(name as never), name);
  for (const name of [
    TOOL_NAME.extract,
    TOOL_NAME.ask,
    TOOL_NAME.subAgent,
    TOOL_NAME.localCommand,
    TOOL_NAME.workspace,
    TOOL_NAME.toolSearch,
    TOOL_NAME.runScript,
  ])
    assert.ok(!names.includes(name), name);
  assert.ok(names.includes(TOOL_NAME.act));
  assert.ok(names.includes(TOOL_NAME.downloads));
});

test("read only drops acting tools and narrows mixed ones, like a read-only task run", () => {
  const readOnly = tools({ ...entry, access: "read" });
  const names = readOnly.map((tool) => tool.name);
  assert.ok(!names.includes(TOOL_NAME.act));
  assert.ok(!names.includes(TOOL_NAME.editPage));
  assert.ok(names.includes(TOOL_NAME.snapshot));
  const tabs = mcpTool(readOnly.find((tool) => tool.name === TOOL_NAME.tabs)!);
  const action = (tabs.inputSchema.properties as Record<string, any>).action;
  assert.deepEqual(action.enum, ["list", "open"]);
  assert.equal(
    mcpTool(readOnly.find((tool) => tool.name === TOOL_NAME.snapshot)!)
      .annotations.readOnlyHint,
    true,
  );
});

test("instructions reuse the agent's browser rules for the tools the local agent has", () => {
  const acting = outsideInstructions(tools(entry));
  const prompt = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
    maxToolSteps: 0,
  });
  const irreversible = "Before an irreversible or public action";
  assert.ok(prompt.includes(irreversible));
  assert.ok(acting.includes(irreversible));
  assert.ok(!acting.includes("extract"));
  assert.ok(!acting.includes("the one the message came from"));
  const reading = outsideInstructions(tools({ ...entry, access: "read" }));
  assert.ok(!reading.includes(irreversible));
});

test("stored local agents keep only valid ids and tokens and default to acting without page scripts", () => {
  assert.deepEqual(
    normalizeOutsideAgents([
      { id: "codex", token: "cd".repeat(32) },
      { id: "Bad Id", token: "cd".repeat(32) },
      { id: "opencode", token: "short" },
      { id: "codex", token: "ef".repeat(32) },
    ]),
    [
      {
        id: "codex",
        name: "codex",
        token: "cd".repeat(32),
        access: "act",
        scripts: false,
        connectedAt: 0,
      },
    ],
  );
});
