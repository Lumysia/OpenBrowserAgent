import assert from "node:assert/strict";
import { test } from "node:test";
import { Agent } from "@earendil-works/pi-agent-core";
import { createProviderStream, piModel } from "../src/background/pi-provider";
import { endAssistantRun } from "../src/shared/chat-updates";
import { normalizeChatContent } from "../src/shared/chats";
import {
  failureOfResponse,
  normalizeReplyFailure,
  REPLY_FAILURE,
  type ReplyFailure,
} from "../src/shared/reply-failure";
import { replyCutOff } from "../src/shared/run-stop";
import { installChrome } from "./fake-chrome";
import { providerFixture } from "./provider-fixtures";

const NOW = 1_800_000_000_000;
const response = (status: number, headers: Record<string, string> = {}) => ({
  status,
  headers,
});

test("a refused key, a limit, a server fault and no answer at all are told apart by the response", () => {
  const provider = { providerId: "p1" };
  assert.deepEqual(failureOfResponse(response(401), provider, NOW), {
    kind: REPLY_FAILURE.keyRejected,
    providerId: "p1",
  });
  assert.deepEqual(failureOfResponse(response(503), provider, NOW), {
    kind: REPLY_FAILURE.unavailable,
    providerId: "p1",
  });
  assert.deepEqual(failureOfResponse(undefined, provider, NOW), {
    kind: REPLY_FAILURE.offline,
    providerId: "p1",
  });
  assert.equal(failureOfResponse(response(400), provider, NOW), undefined);
  assert.deepEqual(
    failureOfResponse(response(429, { "Retry-After": "90" }), provider, NOW),
    {
      kind: REPLY_FAILURE.rateLimited,
      providerId: "p1",
      retryAt: NOW + 90_000,
    },
  );
  assert.deepEqual(failureOfResponse(response(429), provider, NOW), {
    kind: REPLY_FAILURE.rateLimited,
    providerId: "p1",
  });
  assert.equal(
    failureOfResponse(
      response(429, { "retry-after": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      provider,
      NOW,
    )?.retryAt,
    undefined,
  );
});

test("a signed-in provider's 401 asks to sign in again, and its 403 stays an ordinary error", () => {
  const provider = { providerId: "p1", signIn: "chatgpt" as const };
  assert.deepEqual(failureOfResponse(response(401), provider, NOW), {
    kind: REPLY_FAILURE.signIn,
    signIn: "chatgpt",
    providerId: "p1",
  });
  assert.equal(failureOfResponse(response(403), provider, NOW), undefined);
});

test("the failure is stored with the error notice, survives reading the chat back, and ignores junk", () => {
  const failure: ReplyFailure = {
    kind: REPLY_FAILURE.rateLimited,
    providerId: "p1",
    retryAt: NOW,
  };
  const chat = endAssistantRun(
    {
      id: "c",
      title: "t",
      createdAt: 1,
      updatedAt: 1,
      messages: [
        { id: "a", role: "assistant", content: "", createdAt: 1, parts: [] },
      ],
    },
    "a",
    { endedAt: NOW, error: "Too many requests", failure },
  );
  const read = normalizeChatContent(JSON.parse(JSON.stringify(chat)));
  assert.deepEqual(replyCutOff(read.messages[0])?.failure, failure);
  assert.equal(normalizeReplyFailure({ kind: "nope" }), undefined);
  assert.deepEqual(
    normalizeReplyFailure({ kind: "offline", providerId: 4, signIn: "x" }),
    { kind: "offline" },
  );
});

async function failedReply(
  status: number,
  headers: Record<string, string>,
  extra: { providerId?: string; signIn?: "chatgpt" } = {},
) {
  installChrome();
  const fixture = await providerFixture((_request, response) => {
    response.writeHead(status, {
      "content-type": "application/json",
      ...headers,
    });
    response.end(JSON.stringify({ error: { message: "nope" } }));
  });
  try {
    const config = {
      provider: "openai" as const,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1`,
      ...extra,
    };
    const reported: ReplyFailure[] = [];
    const agent = new Agent({
      streamFn: createProviderStream(config, undefined, undefined, (failure) =>
        reported.push(failure),
      ),
      initialState: { model: piModel(config) },
    });
    await agent.prompt("Hi");
    return { reported, errorMessage: agent.state.errorMessage };
  } finally {
    await fixture.close();
  }
}

test("a provider that answers 401 reports a refused key, and an ordinary 400 reports nothing", async () => {
  const unauthorized = await failedReply(401, {}, { providerId: "p1" });
  assert.deepEqual(unauthorized.reported, [
    { kind: REPLY_FAILURE.keyRejected, providerId: "p1" },
  ]);
  const signedIn = await failedReply(
    401,
    {},
    { providerId: "p1", signIn: "chatgpt" },
  );
  assert.deepEqual(signedIn.reported, [
    { kind: REPLY_FAILURE.signIn, signIn: "chatgpt", providerId: "p1" },
  ]);
  const broken = await failedReply(400, {});
  assert.deepEqual(broken.reported, []);
  assert.ok(broken.errorMessage);
});
