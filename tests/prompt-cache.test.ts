import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorPromptCache } from "../src/background/prompt-cache";
import { runPiAgent } from "../src/background/pi-runtime";
import type { UploadedAttachment } from "../src/shared/types";
import { installPiRuntimeBrowser, setupPiRuntime } from "./pi-runtime-helpers";
import {
  providerFixture,
  reply,
  type FixtureRequest,
} from "./provider-fixtures";

installPiRuntimeBrowser();

const EPHEMERAL = { type: "ephemeral" };

type Message = { role: string; content: unknown };
type Payload = { messages: Message[]; [key: string]: unknown };

const text = (value: string, cacheControl?: object) => ({
  type: "text",
  text: value,
  ...(cacheControl ? { cache_control: cacheControl } : {}),
});

const result = (id: string, body: string) => ({
  type: "tool_result",
  tool_use_id: id,
  content: [text(body)],
});

const marksOf = (payload: Payload) =>
  payload.messages.flatMap((message, index) =>
    Array.isArray(message.content) &&
    message.content.some((block) => "cache_control" in block)
      ? [index]
      : [],
  );

function anthropicPayload(steps: number): Payload {
  const messages: Message[] = [{ role: "user", content: [text("Task")] }];
  for (let step = 1; step <= steps; step++)
    messages.push(
      {
        role: "assistant",
        content: [
          text(`step ${step}`),
          { type: "tool_use", id: `t${step}`, name: "snapshot", input: {} },
        ],
      },
      { role: "user", content: [result(`t${step}`, `page ${step}`)] },
    );
  const last = messages.at(-1)!.content as Array<Record<string, unknown>>;
  last[last.length - 1].cache_control = EPHEMERAL;
  return {
    system: [text("System", EPHEMERAL)],
    tools: [{ name: "snapshot", cache_control: EPHEMERAL }],
    messages,
  };
}

test("the message before the latest reply carries a second breakpoint, so a changed latest result leaves the history cached", () => {
  const payload = anthropicPayload(3);
  const anchored = anchorPromptCache(payload) as Payload;
  assert.deepEqual(marksOf(anchored), [4, 6]);
  assert.deepEqual(
    (anchored.messages[4].content as Array<{ cache_control?: object }>)[0]
      .cache_control,
    EPHEMERAL,
  );
  assert.deepEqual(marksOf(payload), [6]);
});

test("a tool-change system message before the latest reply is skipped, and an image block can carry the breakpoint", () => {
  const payload = anthropicPayload(2);
  payload.messages.splice(3, 0, {
    role: "system",
    content: [text("Tools changed")],
  });
  const last = payload.messages[2].content as Array<Record<string, unknown>>;
  last.push({ type: "image", source: { type: "base64", data: "AA==" } });
  const anchored = anchorPromptCache(payload) as Payload;
  assert.deepEqual(marksOf(anchored), [2, 5]);
  assert.ok(
    "cache_control" in (anchored.messages[2].content as Array<object>).at(-1)!,
  );
});

test("without a cache breakpoint, or a reply to anchor behind, the request is left alone", () => {
  const plain = anthropicPayload(2);
  for (const message of plain.messages)
    for (const block of message.content as Array<Record<string, unknown>>)
      delete block.cache_control;
  assert.equal(anchorPromptCache(plain), plain);
  const first = {
    messages: [{ role: "user", content: [text("Task", EPHEMERAL)] }],
  };
  assert.equal(anchorPromptCache(first), first);
  assert.equal(anchorPromptCache("not a request"), "not a request");
});

test("four breakpoints is the most a request may carry", () => {
  const payload = anthropicPayload(3);
  (payload.system as Array<Record<string, unknown>>).push(
    text("More", EPHEMERAL),
  );
  (payload.tools as Array<Record<string, unknown>>).push({
    name: "read",
    cache_control: EPHEMERAL,
  });
  assert.equal(anchorPromptCache(payload), payload);
});

test("chat completions with Anthropic-style cache control get the same anchor on the tool message before the latest reply", () => {
  const payload = {
    tools: [{ type: "function", cache_control: EPHEMERAL }],
    messages: [
      { role: "system", content: [text("System", EPHEMERAL)] },
      { role: "user", content: "Task" },
      { role: "assistant", content: null, tool_calls: [{ id: "a" }] },
      { role: "tool", tool_call_id: "a", content: "page 1" },
      { role: "assistant", content: null, tool_calls: [{ id: "b" }] },
      { role: "tool", tool_call_id: "b", content: [text("page 2", EPHEMERAL)] },
    ],
  };
  const anchored = anchorPromptCache(payload) as Payload;
  assert.deepEqual(anchored.messages[3].content, [text("page 1", EPHEMERAL)]);
  assert.equal(payload.messages[3].content, "page 1");
});

const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg";
const picture: UploadedAttachment = {
  id: "mine",
  name: "mine.png",
  type: "image/png",
  size: 80,
  kind: "image",
  dataUrl: `data:image/png;base64,${PIXEL}`,
};

const unmarked = (value: unknown) =>
  JSON.parse(JSON.stringify(value), (key, item) =>
    key === "cache_control" ? undefined : item,
  );

const cachedPrefix = (request: FixtureRequest, mark: number) =>
  unmarked(request.body.messages.slice(0, mark + 1));

async function anthropicRequests() {
  const script = [
    { calls: [{ id: "a", name: "read", args: { source: "attachment:mine" } }] },
    { calls: [{ id: "b", name: "read", args: { source: "attachment:mine" } }] },
    { calls: [{ id: "c", name: "tabs", args: { action: "list" } }] },
    { calls: [{ id: "d", name: "read", args: { source: "attachment:mine" } }] },
    { text: "Done" },
  ];
  const fixture = await providerFixture((request, response, requests) =>
    reply(response, request.protocol, script[requests.length - 1]),
  );
  const run = setupPiRuntime(fixture.baseUrl, "anthropic");
  run.options.maxToolSteps = 8;
  run.options.setup.attachments = [picture];
  try {
    await runPiAgent(run.options);
    return [...fixture.requests];
  } finally {
    run.close();
    await fixture.close();
  }
}

test("Anthropic: every request can read the history its predecessor cached, though each screenshot is stubbed a step later", async () => {
  const requests = await anthropicRequests();
  assert.equal(requests.length, 5);
  for (const [index, request] of requests.entries()) {
    const marks = marksOf(request.body);
    assert.ok(marks.length >= 1);
    if (index > 0) assert.equal(marks.length, 2, `request ${index + 1}`);
  }
  for (let index = 1; index < requests.length - 1; index++) {
    const [anchor] = marksOf(requests[index].body);
    const next = unmarked(requests[index + 1].body.messages);
    assert.deepEqual(
      cachedPrefix(requests[index], anchor),
      next.slice(0, anchor + 1),
      `request ${index + 1} cached history is a prefix of request ${index + 2}`,
    );
  }
});

test("Anthropic: the last message alone would miss the cache every step that stubs a screenshot", async () => {
  const requests = await anthropicRequests();
  const misses = requests.slice(0, -1).filter((request, index) => {
    const tail = marksOf(request.body).at(-1)!;
    const next = unmarked(requests[index + 1].body.messages);
    return (
      JSON.stringify(cachedPrefix(request, tail)) !==
      JSON.stringify(next.slice(0, tail + 1))
    );
  });
  assert.ok(misses.length >= 2);
});
