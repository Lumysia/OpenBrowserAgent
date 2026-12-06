import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorPromptCache } from "../src/background/prompt-cache";
import { runPiAgent } from "../src/background/pi-runtime";
import { createSystemPrompt } from "../src/background/system-prompt";
import { withTurnContext } from "../src/background/turn-context";
import * as sessions from "../src/background/stream-sessions";
import { normalizeChatContent } from "../src/shared/chats";
import { streamPartFromChunk } from "../src/shared/chat-stream-parts";
import {
  appendAssistantPart,
  discardAssistantParts,
  endAssistantRun,
  updateAssistantRunMetrics,
  updateMessageReplay,
} from "../src/shared/chat-updates";
import type { ProviderId } from "../src/shared/providers";
import type {
  AiStreamResponse,
  Chat,
  ChatMessage,
  UploadedAttachment,
} from "../src/shared/types";
import { installPiRuntimeBrowser, setupPiRuntime } from "./pi-runtime-helpers";
import {
  providerFixture,
  reply,
  type FixtureReply,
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

test("Anthropic: every request can read the history its predecessor cached, except where an older image became a stub", async () => {
  const requests = await anthropicRequests();
  assert.equal(requests.length, 5);
  for (const [index, request] of requests.entries()) {
    const marks = marksOf(request.body);
    assert.ok(marks.length >= 1);
    if (index > 0) assert.equal(marks.length, 2, `request ${index + 1}`);
  }
  let stubbed = 0;
  for (let index = 1; index < requests.length - 1; index++) {
    const [anchor] = marksOf(requests[index].body);
    const cached = cachedPrefix(requests[index], anchor);
    const next = unmarked(requests[index + 1].body.messages);
    const changed = cached.findIndex(
      (message: unknown, position: number) =>
        JSON.stringify(message) !== JSON.stringify(next[position]),
    );
    if (changed < 0) continue;
    stubbed++;
    assert.match(
      JSON.stringify(next[changed]),
      /no longer in context/,
      `request ${index + 2}`,
    );
  }
  assert.equal(stubbed, 1);
});

function applyRunEvents(
  initial: Chat,
  assistantId: string,
  events: AiStreamResponse[],
): Chat {
  let chat = initial;
  for (const event of events) {
    if (event.type === "chunk") {
      const { delta, part, discard } = streamPartFromChunk(event.chunk);
      chat = discard
        ? discardAssistantParts(chat, assistantId, discard)
        : appendAssistantPart(chat, { messageId: assistantId, delta, part });
    } else if (event.type === "metrics") {
      chat = updateAssistantRunMetrics(chat, assistantId, event.metrics);
    } else if (event.type === "messageReplay") {
      chat = updateMessageReplay(chat, event);
    }
  }
  chat = endAssistantRun(chat, assistantId, { endedAt: Date.now() });
  const normalized = normalizeChatContent(chat);
  return { ...chat, ...normalized };
}

function makeChat(agentId: string, messages: ChatMessage[]): Chat {
  return {
    id: crypto.randomUUID(),
    title: "Cache check",
    agentId,
    kind: "normal",
    messages,
    createdAt: 1,
    updatedAt: 1,
  };
}

async function runChatTurn(options: {
  baseUrl: string;
  provider: ProviderId;
  chat: Chat;
  userMessage: ChatMessage;
  turnNotes?: string[];
  modelName?: string;
}) {
  const { baseUrl, provider, userMessage, turnNotes = [] } = options;
  const run = setupPiRuntime(baseUrl, provider);
  run.close();
  const session = sessions.createStreamSession(options.chat.id);
  const assistantId = crypto.randomUUID();
  const chatWithTurn: Chat = {
    ...options.chat,
    messages: [
      ...options.chat.messages,
      userMessage,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        parts: [],
        createdAt: userMessage.createdAt + 1,
      },
    ],
  };
  const system = createSystemPrompt({
    agent: run.options.setup.agent,
    skills: [],
    bridges: 0,
    now: new Date("2026-12-06T12:00:00Z"),
    timeZone: "UTC",
  });
  const requestMessages = withTurnContext(
    [...options.chat.messages, userMessage],
    turnNotes,
  );
  try {
    await runPiAgent({
      ...run.options,
      session,
      model: {
        ...run.options.model,
        ...(options.modelName ? { modelName: options.modelName } : {}),
      },
      system,
      messages: requestMessages,
      messageId: assistantId,
    });
    return applyRunEvents(chatWithTurn, assistantId, session.events);
  } finally {
    sessions.abortSession(options.chat.id);
  }
}

function assertStartsWithPrefix(previous: unknown[], next: unknown[]) {
  const prevJson = JSON.stringify(previous);
  const nextJson = JSON.stringify(next);
  assert.ok(
    prevJson.startsWith("[") && prevJson.endsWith("]"),
    "expected JSON array",
  );
  assert.ok(next.length > previous.length, "expected next array to grow");
  assert.equal(nextJson.slice(0, prevJson.length - 1), prevJson.slice(0, -1));
  assert.equal(nextJson[prevJson.length - 1], ",");
}

for (const protocol of ["openai-responses", "openai"] as const) {
  test(`${protocol}: follow-up turn sends byte-identical prefix of previous turn's last request`, async () => {
    const script: FixtureReply[] = [
      {
        thinking: "Plan the lookup.",
        text: "Checking tabs.",
        calls: [
          {
            id: protocol === "openai-responses" ? "call_1|fc_1" : "call_1",
            name: "tabs",
            args: { action: "list" },
          },
          {
            id: protocol === "openai-responses" ? "call_2|fc_2" : "call_2",
            name: "editPage",
            args: {
              tabId: 42,
              code: "x".repeat(220),
            },
          },
        ],
      },
      { thinking: "Summarize.", text: "Done with turn 1." },
      { thinking: "Check follow-up.", text: "Here is turn 2." },
      { text: "Turn 3 done." },
    ];
    const fixture = await providerFixture((request, response, requests) =>
      reply(response, request.protocol, script[requests.length - 1]),
    );
    try {
      let chat = makeChat("default", []);
      chat = await runChatTurn({
        baseUrl: fixture.baseUrl,
        provider: protocol,
        chat,
        userMessage: {
          id: "u1",
          role: "user",
          content: "First question",
          createdAt: 10,
          metadata: { context: "<selected_tabs>tab 42</selected_tabs>" },
        },
        turnNotes: [
          "Tools without a tabId work on Tab 42.",
          "<current_time>Sunday 2026-12-06T12:00:00+00:00 (UTC)</current_time>",
        ],
      });
      assert.equal(fixture.requests.length, 2);
      const turn1Last = fixture.requests[1].body;

      chat = await runChatTurn({
        baseUrl: fixture.baseUrl,
        provider: protocol,
        chat,
        userMessage: {
          id: "u2",
          role: "user",
          content: "Follow-up question",
          createdAt: 20,
        },
        turnNotes: [
          "Tools without a tabId work on Tab 42.",
          "<current_time>Sunday 2026-12-06T12:00:46+00:00 (UTC)</current_time>",
        ],
      });
      assert.equal(fixture.requests.length, 3);
      const turn2Assistant = chat.messages.at(-1)!;
      assert.equal(
        turn2Assistant.parts?.some(
          (part) =>
            part.text?.includes("Checking tabs.") ||
            part.text?.includes("Done with turn 1."),
        ),
        false,
      );
      const turn2First = fixture.requests[2].body;

      assert.deepEqual(turn2First.tools, turn1Last.tools);
      if (protocol === "openai-responses") {
        assert.equal(turn2First.prompt_cache_key, turn1Last.prompt_cache_key);
        assert.deepEqual(turn2First.reasoning, turn1Last.reasoning);
        assert.deepEqual(turn2First.include, turn1Last.include);
        assertStartsWithPrefix(turn1Last.input, turn2First.input);
      } else {
        assertStartsWithPrefix(turn1Last.messages, turn2First.messages);
      }

      await runChatTurn({
        baseUrl: fixture.baseUrl,
        provider: protocol,
        chat,
        userMessage: {
          id: "u3",
          role: "user",
          content: "Third question",
          createdAt: 30,
        },
      });
      assert.equal(fixture.requests.length, 4);
      const turn3First = fixture.requests[3].body;
      if (protocol === "openai-responses") {
        assertStartsWithPrefix(turn2First.input, turn3First.input);
      } else {
        assertStartsWithPrefix(turn2First.messages, turn3First.messages);
      }
    } finally {
      await fixture.close();
    }
  });
}

test("openai-responses: tool-less turn keeps reasoning, text signature, and user context byte-identical on follow-up", async () => {
  const script: FixtureReply[] = [
    { thinking: "Think deeply.", text: "First reply." },
    { text: "Second reply." },
  ];
  const fixture = await providerFixture((request, response, requests) =>
    reply(response, request.protocol, script[requests.length - 1]),
  );
  try {
    let chat = makeChat("default", []);
    chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "openai-responses",
      chat,
      userMessage: { id: "u1", role: "user", content: "Hi", createdAt: 10 },
      turnNotes: ["<current_time>Sunday 2026-12-06T12:00:00</current_time>"],
    });
    await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "openai-responses",
      chat,
      userMessage: { id: "u2", role: "user", content: "Again", createdAt: 20 },
      turnNotes: ["<current_time>Sunday 2026-12-06T12:01:00</current_time>"],
    });
    assertStartsWithPrefix(
      fixture.requests[0].body.input,
      fixture.requests[1].body.input,
    );
  } finally {
    await fixture.close();
  }
});

test("Anthropic: follow-up turn keeps prefix byte-identical and preserves the anchor breakpoint on Turn 1's cached tail", async () => {
  const script: FixtureReply[] = [
    {
      thinking: "Plan.",
      text: "Running.",
      calls: [{ id: "tool_1", name: "tabs", args: { action: "list" } }],
    },
    { thinking: "Done.", text: "Turn 1 answer." },
    { text: "Turn 2 answer." },
  ];
  const fixture = await providerFixture((request, response, requests) =>
    reply(response, request.protocol, script[requests.length - 1]),
  );
  try {
    let chat = makeChat("default", []);
    chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "anthropic",
      chat,
      userMessage: { id: "u1", role: "user", content: "Start", createdAt: 10 },
      turnNotes: ["<current_time>2026-12-06T12:00:00</current_time>"],
    });
    await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "anthropic",
      chat,
      userMessage: { id: "u2", role: "user", content: "Next", createdAt: 20 },
      turnNotes: ["<current_time>2026-12-06T12:01:00</current_time>"],
    });
    const turn1Last = fixture.requests[1].body;
    const turn2First = fixture.requests[2].body;
    assert.deepEqual(turn2First.system, turn1Last.system);
    assert.deepEqual(turn2First.tools, turn1Last.tools);
    assertStartsWithPrefix(
      unmarked(turn1Last.messages),
      unmarked(turn2First.messages),
    );
    const turn1Marks = marksOf(turn1Last);
    const turn2Marks = marksOf(turn2First);
    assert.equal(turn2Marks.length, 2);
    assert.equal(turn2Marks[0], turn1Marks.at(-1));
    assert.equal(turn2Marks[1], turn2First.messages.length - 1);
  } finally {
    await fixture.close();
  }
});

test("switching models between turns still replays cleanly without foreign thinking signatures", async () => {
  const fixture = await providerFixture((request, response, requests) =>
    reply(
      response,
      request.protocol,
      requests.length === 1
        ? { thinking: "Anthropic thought.", text: "First." }
        : { text: "Second." },
    ),
  );
  try {
    let chat = makeChat("default", []);
    chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "anthropic",
      chat,
      userMessage: { id: "u1", role: "user", content: "One", createdAt: 10 },
    });
    await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "openai-responses",
      chat,
      userMessage: { id: "u2", role: "user", content: "Two", createdAt: 20 },
    });
    const inputJson = JSON.stringify(fixture.requests[1].body.input);
    assert.doesNotMatch(inputJson, /fixture-signature/);
    assert.match(inputJson, /First\./);
  } finally {
    await fixture.close();
  }
});

test("openai-responses: cached_tokens in input_tokens_details populates cachedInputTokens accurately", async () => {
  const fixture = await providerFixture((request, response, requests) =>
    reply(
      response,
      request.protocol,
      requests.length === 1
        ? {
            calls: [
              { id: "call_1|fc_1", name: "tabs", args: { action: "list" } },
            ],
            usage: {
              input_tokens: 1500,
              input_tokens_details: { cached_tokens: 1024 },
              output_tokens: 50,
              total_tokens: 1550,
            },
          }
        : {
            text: "Done",
            usage: {
              input_tokens: 2000,
              input_tokens_details: { cached_tokens: 1408 },
              output_tokens: 40,
              total_tokens: 2040,
            },
          },
    ),
  );
  try {
    const chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "openai-responses",
      chat: makeChat("default", []),
      userMessage: { id: "u1", role: "user", content: "Usage?", createdAt: 10 },
    });
    const assistant = chat.messages.at(-1)!;
    const metrics = assistant.metadata?.runMetrics as {
      usage?: { inputTokens?: number; cachedInputTokens?: number };
      modelCalls?: number;
      largestInputTokens?: number;
    };
    assert.equal(metrics.modelCalls, 2);
    assert.equal(metrics.largestInputTokens, 2000);
    assert.equal(metrics.usage?.inputTokens, 3500);
    assert.equal(metrics.usage?.cachedInputTokens, 2432);
  } finally {
    await fixture.close();
  }
});
