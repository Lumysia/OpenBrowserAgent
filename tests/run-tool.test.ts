import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { runTool } from "../src/background/tools/run-tool";
import type {
  RunContext,
  ToolContext,
  ToolDefinition,
} from "../src/background/tools/types";

const LIMIT_MS = 100;

function pageTool(pageMs: number): ToolDefinition {
  return {
    name: "fixturePage",
    group: "pages",
    effects: "read",
    timeoutMs: LIMIT_MS,
    summary: "",
    description: "",
    parameters: {},
    async execute(_input, { run, signal }) {
      await delay(pageMs, undefined, { signal });
      const answer = await run.askHelper("system", "prompt", signal);
      await delay(pageMs, undefined, { signal });
      return { text: answer };
    },
  };
}

function run(tool: ToolDefinition, askHelper: RunContext["askHelper"]) {
  const context = {
    run: { askHelper, visited: { current: [] } } as unknown as RunContext,
    toolCallId: "call",
    progress() {},
  } as ToolContext;
  return runTool(tool, {}, context);
}

test("a slow helper model does not use up a page tool's time limit", async () => {
  const outcome = await run(pageTool(20), async (_system, _prompt, signal) => {
    await delay(LIMIT_MS * 3, undefined, { signal });
    return "answer";
  });
  assert.equal(outcome.isError, false);
  assert.equal(outcome.text, "answer");
});

test("time on the page before and after a helper request adds up", async () => {
  const outcome = await run(pageTool(LIMIT_MS * 0.7), async () => "answer");
  assert.equal(outcome.isError, true);
  assert.equal(
    outcome.text,
    "fixturePage timed out after 0.1 s waiting for the browser. The page may be busy or showing a dialog; try again or take a screenshot.",
  );
});

test("helper model failures say they come from the helper model", async () => {
  const outcome = await run(pageTool(1), async () => {
    throw new Error("Request timed out.");
  });
  assert.equal(outcome.isError, true);
  assert.equal(
    outcome.text,
    "The helper model request failed: Request timed out.",
  );
});

test("stopping the run stops a pending helper request", async () => {
  const controller = new AbortController();
  let aborted = false;
  const running = runTool(
    pageTool(1),
    {},
    {
      run: {
        askHelper: (_system, _prompt, signal) =>
          new Promise<string>((_resolve, reject) =>
            signal?.addEventListener("abort", () => {
              aborted = true;
              reject(signal.reason);
            }),
          ),
      } as RunContext,
      toolCallId: "call",
      signal: controller.signal,
      progress() {},
    },
  );
  await delay(20);
  controller.abort();
  await assert.rejects(running, { name: "AbortError" });
  assert.equal(aborted, true);
});

test("pages a tool read join the visited list once, and only changes are reported", async () => {
  const tool: ToolDefinition = {
    name: "fixtureRead",
    effects: "read",
    summary: "",
    description: "",
    parameters: {},
    async execute(input) {
      return {
        text: "Page text",
        sources: (input.urls as string[]).map((url) => ({
          kind: "page" as const,
          title: `Read ${url}`,
          url,
          snippet: "About the page",
        })),
      };
    },
  };
  const visited = {
    current: [
      {
        id: "source_1",
        kind: "search" as const,
        title: "Search result A",
        url: "https://a.example/#top",
        createdAt: 1,
      },
    ],
  };
  const context = {
    run: { visited } as unknown as RunContext,
    toolCallId: "call",
    progress() {},
  } as ToolContext;
  const outcome = await runTool(
    tool,
    {
      urls: ["https://a.example/", "https://b.example/", "https://a.example/"],
    },
    context,
  );
  assert.equal(outcome.text, "Page text");
  assert.deepEqual(
    visited.current.map((source) => [source.id, source.kind, source.url]),
    [
      ["source_1", "page", "https://a.example/#top"],
      ["source_2", "page", "https://b.example/"],
    ],
  );
  assert.deepEqual(
    (outcome.output._sources as Array<{ id: string }>).map(
      (source) => source.id,
    ),
    ["source_1", "source_2"],
  );

  const again = await runTool(
    tool,
    { urls: ["https://b.example/#section"] },
    context,
  );
  assert.equal(again.output._sources, undefined);
  assert.equal(visited.current.length, 2);
});

test("a result without a URL stays out of the visited list", async () => {
  const tool: ToolDefinition = {
    name: "fixtureFile",
    effects: "read",
    summary: "",
    description: "",
    parameters: {},
    async execute() {
      return {
        text: "File text",
        sources: [{ kind: "file" as const, title: "notes.txt" }],
      };
    },
  };
  const visited = { current: [] };
  const outcome = await runTool(tool, {}, {
    run: { visited } as unknown as RunContext,
    toolCallId: "call",
    progress() {},
  } as ToolContext);
  assert.deepEqual(visited.current, []);
  assert.equal(outcome.output._sources, undefined);
});

test("pages a sub-agent visited join the parent's list under the parent's ids", async () => {
  const tool: ToolDefinition = {
    name: "subAgent",
    effects: "read",
    summary: "",
    description: "",
    parameters: {},
    async execute() {
      return {
        text: "Sub-agent finished",
        sources: [
          {
            id: "source_1",
            kind: "page" as const,
            title: "Child page",
            url: "https://child.example/",
            createdAt: 5,
          },
          {
            id: "source_2",
            kind: "page" as const,
            title: "Shared page",
            url: "https://shared.example/",
            createdAt: 6,
          },
        ],
      };
    },
  };
  const visited = {
    current: [
      {
        id: "source_1",
        kind: "page" as const,
        title: "Shared page",
        url: "https://shared.example/",
        createdAt: 1,
      },
    ],
  };
  const outcome = await runTool(tool, {}, {
    run: { visited } as unknown as RunContext,
    toolCallId: "call",
    progress() {},
  } as ToolContext);
  assert.deepEqual(
    visited.current.map((source) => [source.id, source.url]),
    [
      ["source_1", "https://shared.example/"],
      ["source_2", "https://child.example/"],
    ],
  );
  assert.deepEqual(
    (outcome.output._sources as Array<{ id: string }>).map(
      (source) => source.id,
    ),
    ["source_2"],
  );
});
