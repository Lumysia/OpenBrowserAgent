import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { DEFAULT_AGENT, normalizeAgents } from "../src/shared/agents";
import { getMessages } from "../src/shared/i18n";
import { runTool } from "../src/background/tools/run-tool";
import { createToolSet } from "../src/background/tools/registry";
import * as sessions from "../src/background/stream-sessions";
import type {
  RunContext,
  ToolContext,
  ToolDefinition,
} from "../src/background/tools/types";
import type { Agent } from "../src/shared/types";
import { installChrome } from "./fake-chrome";
import { setupPiRuntime, installPiRuntimeBrowser } from "./pi-runtime-helpers";

installPiRuntimeBrowser();

const t = getMessages("en-US").sidepanel;

const created: string[] = [];

beforeEach(() => {
  installChrome();
});

afterEach(() => {
  for (const chatId of created.splice(0)) sessions.abortSession(chatId);
});

const asking: Agent = {
  ...DEFAULT_AGENT,
  id: "careful",
  builtin: undefined,
  toolGroups: ["pages"],
  askGroups: ["localExecution", "mcp"],
};

function fixtureTool(
  effects: ToolDefinition["effects"] = "act",
  ran: string[] = [],
): ToolDefinition {
  return {
    name: "localCommand",
    group: "localExecution",
    effects,
    summary: "",
    description: "",
    parameters: {},
    async execute(input) {
      ran.push(String(input.command));
      return { text: "ran" };
    },
  };
}

function context(agent: Agent, extra: Partial<RunContext> = {}) {
  const chatId = crypto.randomUUID();
  created.push(chatId);
  const session = sessions.createStreamSession(chatId);
  const progress: Array<Record<string, unknown>> = [];
  const run = {
    agent,
    session,
    visited: { current: [] },
    ...extra,
  } as unknown as RunContext;
  return {
    session,
    progress,
    context: {
      run,
      toolCallId: "call-1",
      progress: (details) => progress.push(details),
    } as ToolContext,
  };
}

const answer = (label: string) => [{ question: "q", answers: [label] }];

test("a call in an Ask group waits for the user and runs once allowed", async () => {
  const ran: string[] = [];
  const { session, progress, context: ctx } = context(asking);
  const running = runTool(fixtureTool("act", ran), { command: "ls -la" }, ctx);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(ran, []);
  const asked = progress[0] as {
    awaitingApproval: boolean;
    approvalQuestions: Array<{
      question: string;
      options: Array<{ label: string; description?: string }>;
    }>;
  };
  assert.equal(asked.awaitingApproval, true);
  assert.equal(asked.approvalQuestions[0].question, "Allow localCommand?");
  assert.deepEqual(
    asked.approvalQuestions[0].options.map((option) => option.label),
    [t.approvalAllow, t.approvalDeny],
  );
  assert.equal(asked.approvalQuestions[0].options[0].description, "ls -la");
  sessions.answerQuestion(session, "call-1", answer(t.approvalAllow));
  const outcome = await running;
  assert.equal(outcome.isError, false);
  assert.deepEqual(ran, ["ls -la"]);
});

test("a refusal, or a message instead of an answer, keeps the call from running", async () => {
  for (const reply of ["deny", "skip"] as const) {
    const ran: string[] = [];
    const { session, context: ctx } = context(asking);
    const running = runTool(fixtureTool("act", ran), { command: "rm x" }, ctx);
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (reply === "deny")
      sessions.answerQuestion(session, "call-1", answer(t.approvalDeny));
    else session.questions.get("call-1")?.skip();
    const outcome = await running;
    assert.equal(outcome.isError, true);
    assert.deepEqual(ran, []);
    assert.match(
      outcome.text,
      reply === "deny" ? /did not allow/ : /wrote a message instead/,
    );
  }
});

test("reading tools, Allow groups and other groups never ask", async () => {
  const ran: string[] = [];
  const reading = context(asking);
  assert.equal(
    (await runTool(fixtureTool("read", ran), { command: "a" }, reading.context))
      .isError,
    false,
  );
  const allowing = context({
    ...asking,
    toolGroups: ["pages", "localExecution"],
    askGroups: undefined,
  });
  await runTool(fixtureTool("act", ran), { command: "b" }, allowing.context);
  const other = context(asking);
  await runTool(
    { ...fixtureTool("act", ran), group: "browser" },
    { command: "c" },
    other.context,
  );
  assert.deepEqual(ran, ["a", "b", "c"]);
  assert.equal(reading.progress.length + allowing.progress.length, 0);
  assert.equal(other.progress.length, 0);
});

test("a run on its own never gets the tools of an Ask group", () => {
  const setup = setupPiRuntime("http://127.0.0.1:9", "openai");
  setup.close();
  const base = { ...setup.options.setup, agent: asking, mcpServers: [] };
  const names = (extra: Record<string, unknown>) =>
    createToolSet({ ...base, ...extra } as never)
      .declared()
      .map((tool) => tool.name);
  assert.ok(names({}).includes("localCommand"));
  assert.ok(
    !names({
      unattended: { readOnly: false, needsUser() {}, report() {} },
    }).includes("localCommand"),
  );
});

test("Ask is only offered for local commands and connected tools, and never beside Allow", () => {
  const [agent] = normalizeAgents([
    {
      ...asking,
      toolGroups: ["pages", "mcp"],
      askGroups: ["localExecution", "mcp", "browser", "tasks"],
    } as never,
  ]).filter((item) => item.id === "careful");
  assert.deepEqual(agent.askGroups, ["localExecution"]);
  const [none] = normalizeAgents([
    { ...asking, askGroups: ["browser"] } as never,
  ]).filter((item) => item.id === "careful");
  assert.equal(none.askGroups, undefined);
});
