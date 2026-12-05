import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assistantSegments,
  MIN_FOLDED_TOOL_CALLS,
} from "../entrypoints/sidepanel/tool-runs";
import { toolRunSummary } from "../entrypoints/sidepanel/tool-step-summary";
import { getMessages } from "../src/shared/i18n";
import { TOOL_NAME } from "../src/shared/tool-names";
import { UI_LANGUAGES } from "../src/shared/ui-languages";
import {
  CHAT_PART_STATE,
  toolPartType,
  type ChatPart,
} from "../src/shared/types";

const tool = (id: string, name: string, input: object = {}): ChatPart => ({
  id,
  type: toolPartType(name),
  toolName: name,
  state: CHAT_PART_STATE.outputAvailable,
  input,
  output: {},
});
const text = (id: string, value: string): ChatPart => ({
  id,
  type: "text",
  text: value,
});
const reasoning = (id: string): ChatPart => ({
  id,
  type: "reasoning",
  text: "Thinking it over",
});
const never = () => false;
const shape = (
  parts: ChatPart[],
  pinned: (part: ChatPart) => boolean = never,
) =>
  assistantSegments(parts, pinned).map((segment) =>
    segment.type === "run"
      ? `run(${segment.key}:${segment.parts.map((part) => part.id).join(",")})`
      : segment.part.id,
  );

test("consecutive tool calls fold into one run that model text splits", () => {
  assert.deepEqual(
    shape([
      text("t1", "Looking at the page."),
      tool("a", TOOL_NAME.snapshot),
      reasoning("r1"),
      tool("b", TOOL_NAME.find),
      tool("c", TOOL_NAME.read),
      text("t2", "Found it, now the second page."),
      tool("d", TOOL_NAME.read),
      tool("e", TOOL_NAME.act),
      text("t3", "Done."),
    ]),
    ["t1", "run(a:a,r1,b,c)", "t2", "run(d:d,e)", "t3"],
  );
});

test("a single tool call stays its own fold, with its reasoning outside", () => {
  assert.equal(MIN_FOLDED_TOOL_CALLS, 2);
  assert.deepEqual(
    shape([reasoning("r1"), tool("a", TOOL_NAME.read), text("t", "Done.")]),
    ["r1", "a", "t"],
  );
});

test("pinned calls stay open and split the run around them", () => {
  const pinned = (part: ChatPart) => part.toolName === TOOL_NAME.ask;
  assert.deepEqual(
    shape(
      [
        tool("a", TOOL_NAME.read),
        tool("b", TOOL_NAME.find),
        tool("q", TOOL_NAME.ask),
        tool("c", TOOL_NAME.read),
        tool("d", TOOL_NAME.act),
      ],
      pinned,
    ),
    ["run(a:a,b)", "q", "run(c:c,d)"],
  );
});

test("empty text and hidden parts don't split a run", () => {
  assert.deepEqual(
    shape([
      tool("a", TOOL_NAME.read),
      text("blank", "  "),
      { id: "n", type: "notice", text: "stopped" },
      tool("b", TOOL_NAME.read),
    ]),
    ["run(a:a,b)"],
  );
});

test("the run key stays the first call's id while the run grows", () => {
  const parts = [tool("a", TOOL_NAME.read), tool("b", TOOL_NAME.find)];
  const before = assistantSegments(parts, never);
  const after = assistantSegments(
    [...parts, reasoning("r"), tool("c", TOOL_NAME.act)],
    never,
  );
  assert.equal(before[0].type === "run" && before[0].key, "a");
  assert.equal(after[0].type === "run" && after[0].key, "a");
});

test("a run summary counts calls per kind, most frequent first", () => {
  const t = getMessages("en-US");
  const calls = [
    tool("a", TOOL_NAME.webSearch),
    tool("b", TOOL_NAME.read, { source: "tab:1" }),
    tool("c", TOOL_NAME.read, { source: "tab:1" }),
    tool("d", TOOL_NAME.read, { source: "https://example.com" }),
    tool("e", TOOL_NAME.act, {
      steps: [
        { action: "click" },
        { action: "type" },
        { action: "click" },
        { action: "other" },
      ],
    }),
    tool("f", "mcp__docs__lookup"),
  ].map((part) => ({ name: part.toolName as string, part }));
  assert.equal(
    toolRunSummary(calls, t),
    "Read 2 sources, clicked 2 elements, searched the web 1 time, typed in 1 field, ran 1 other step, called 1 tool",
  );
});

test("act steps count only the ones that ran", () => {
  const t = getMessages("en-US");
  const part = {
    ...tool("a", TOOL_NAME.act, {
      steps: [{ action: "click" }, { action: "click" }, { action: "type" }],
    }),
    output: { done: 1 },
  };
  assert.equal(
    toolRunSummary([{ name: TOOL_NAME.act, part }], t),
    "Clicked 1 element",
  );
});

test("every locale words a run summary for every tool name", () => {
  for (const { code } of UI_LANGUAGES) {
    const t = getMessages(code);
    for (const name of Object.values(TOOL_NAME)) {
      const summary = toolRunSummary([{ name, part: tool("x", name) }], t);
      assert.ok(summary && !summary.includes("{"), `${code} ${name}`);
    }
  }
});
