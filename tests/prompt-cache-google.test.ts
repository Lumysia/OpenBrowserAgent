import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertStartsWithPrefix,
  makeChat,
  runChatTurn,
} from "./chat-turn-helpers";
import { installPiRuntimeBrowser } from "./pi-runtime-helpers";
import {
  providerFixture,
  reply,
  type FixtureReply,
  type FixtureRequest,
} from "./provider-fixtures";

installPiRuntimeBrowser();

const SIGNATURE = "Zml4dHVyZS1zaWduYXR1cmU=";

type Part = Record<string, unknown>;
type Content = { role: string; parts: Part[] };

const signedCalls = (request: FixtureRequest) =>
  (request.body.contents as Content[])
    .flatMap((content) => content.parts)
    .filter((part) => part.functionCall && part.thoughtSignature === SIGNATURE);

test("google: follow-up turn sends byte-identical prefix of previous turn's last request and keeps thought signatures", async () => {
  const script: FixtureReply[] = [
    {
      thinking: "Plan the lookup.",
      text: "Checking tabs.",
      calls: [
        { id: "call_1", name: "tabs", args: { action: "list" } },
        {
          id: "call_2",
          name: "editPage",
          args: { tabId: 42, code: "x".repeat(220) },
        },
      ],
    },
    { thinking: "Summarize.", text: "Done with turn 1." },
    {
      thinking: "Check follow-up.",
      text: "Here is turn 2.",
      calls: [{ id: "call_3", name: "tabs", args: { action: "list" } }],
    },
    { text: "Turn 2 done." },
    { text: "Turn 3 done." },
  ];
  const fixture = await providerFixture((request, response, requests) =>
    reply(response, request.protocol, script[requests.length - 1]),
  );
  try {
    let chat = makeChat("default", []);
    chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "gemini",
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
    const turn1Last = fixture.requests[1];
    assert.equal(signedCalls(turn1Last).length, 2);

    chat = await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "gemini",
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
    assert.equal(fixture.requests.length, 4);
    const turn2First = fixture.requests[2];
    assert.equal(signedCalls(turn2First).length, 2);

    for (const key of ["systemInstruction", "tools", "generationConfig"])
      assert.deepEqual(turn2First.body[key], turn1Last.body[key], key);
    assert.equal(turn2First.url, turn1Last.url);
    assertStartsWithPrefix(turn1Last.body.contents, turn2First.body.contents);

    await runChatTurn({
      baseUrl: fixture.baseUrl,
      provider: "gemini",
      chat,
      userMessage: {
        id: "u3",
        role: "user",
        content: "Third question",
        createdAt: 30,
      },
    });
    assert.equal(fixture.requests.length, 5);
    const turn3First = fixture.requests[4];
    assert.equal(signedCalls(turn3First).length, 3);
    assertStartsWithPrefix(
      fixture.requests[3].body.contents,
      turn3First.body.contents,
    );
  } finally {
    await fixture.close();
  }
});
