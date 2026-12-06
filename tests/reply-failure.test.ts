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
import { PROVIDER_SIGN_INS } from "../src/shared/provider-sign-in";
import { saveProviderCredential } from "../src/shared/sign-in/tokens";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { installChrome } from "./fake-chrome";
import { providerFixture } from "./provider-fixtures";

const NOW = 1_800_000_000_000;
const response = (status: number, headers: Record<string, string> = {}) => ({
  status,
  headers,
});

test("a refused key, a limit, a server fault and no answer at all are told apart by the response", () => {
  const provider = { providerId: "p1" };
  assert.deepEqual(
    failureOfResponse({ response: response(401) }, provider, NOW),
    {
      kind: REPLY_FAILURE.keyRejected,
      providerId: "p1",
    },
  );
  assert.deepEqual(
    failureOfResponse({ response: response(503) }, provider, NOW),
    {
      kind: REPLY_FAILURE.unavailable,
      providerId: "p1",
    },
  );
  assert.deepEqual(failureOfResponse({ unreachable: true }, provider, NOW), {
    kind: REPLY_FAILURE.offline,
    providerId: "p1",
  });
  assert.equal(
    failureOfResponse({ response: response(400) }, provider, NOW),
    undefined,
  );
  assert.equal(failureOfResponse({}, provider, NOW), undefined);
  assert.equal(
    failureOfResponse({ response: response(401) }, { keyless: true }, NOW),
    undefined,
  );
  assert.deepEqual(
    failureOfResponse(
      { response: response(429, { "Retry-After": "90" }) },
      provider,
      NOW,
    ),
    {
      kind: REPLY_FAILURE.rateLimited,
      providerId: "p1",
      retryAt: NOW + 90_000,
    },
  );
  assert.deepEqual(
    failureOfResponse({ response: response(429) }, provider, NOW),
    {
      kind: REPLY_FAILURE.rateLimited,
      providerId: "p1",
    },
  );
  assert.equal(
    failureOfResponse(
      {
        response: response(429, {
          "retry-after": "Wed, 21 Oct 2015 07:28:00 GMT",
        }),
      },
      provider,
      NOW,
    )?.retryAt,
    undefined,
  );
});

test("a signed-in provider's 401 asks to sign in again, and its 403 stays an ordinary error", () => {
  const provider = { providerId: "p1", signIn: "chatgpt" as const };
  assert.deepEqual(
    failureOfResponse({ response: response(401) }, provider, NOW),
    {
      kind: REPLY_FAILURE.signIn,
      signIn: "chatgpt",
      providerId: "p1",
    },
  );
  assert.equal(
    failureOfResponse({ response: response(403) }, provider, NOW),
    undefined,
  );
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
    {
      kind: REPLY_FAILURE.signIn,
      signIn: "chatgpt",
      providerId: "p1",
      missing: true,
    },
  ]);
  const broken = await failedReply(400, {});
  assert.deepEqual(broken.reported, []);
  assert.ok(broken.errorMessage);
});

test("a 401 on a signed-in provider refreshes the token once and retries, and a second 401 marks the token refused", async () => {
  const { local } = installChrome();
  const realFetch = globalThis.fetch;
  const issued: string[] = [];
  const fixture = await providerFixture((_request, response) => {
    response.writeHead(401, { "content-type": "application/json" });
    response.end("{}");
  });
  globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url !== PROVIDER_SIGN_INS.chatgpt.tokenUrl)
      return realFetch(input, init);
    issued.push(
      String(new URLSearchParams(String(init?.body)).get("refresh_token")),
    );
    return Response.json({
      access_token: "access-new",
      refresh_token: "refresh-new",
      expires_in: 3600,
      scope: "openid chatgpt.tokens.use.direct",
    });
  };
  try {
    await saveProviderCredential("p1", {
      signIn: "chatgpt",
      access: "access-old",
      refresh: "refresh-old",
      expires: Date.now() + 3_600_000,
      clientId: "client",
    });
    const config = {
      provider: "openai" as const,
      apiKey: "",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1`,
      providerId: "p1",
      signIn: "chatgpt" as const,
    };
    const reported: ReplyFailure[] = [];
    const agent = new Agent({
      streamFn: createProviderStream(config, undefined, undefined, (failure) =>
        reported.push(failure),
      ),
      initialState: { model: piModel(config) },
    });
    await agent.prompt("Hi");
    assert.deepEqual(
      fixture.requests.map((request) => request.headers.authorization),
      ["Bearer access-old", "Bearer access-new"],
    );
    assert.deepEqual(issued, ["refresh-old"]);
    assert.deepEqual(reported, [
      { kind: REPLY_FAILURE.signIn, signIn: "chatgpt", providerId: "p1" },
    ]);
    assert.deepEqual(local.data[STORAGE_KEYS.rejectedSignIns], {
      p1: "refresh-new",
    });
  } finally {
    globalThis.fetch = realFetch;
    await fixture.close();
  }
});

test("a provider nobody answers for is offline, and a Gemini key error is told from a lost connection", async () => {
  installChrome();
  const offlineConfig = {
    provider: "openai" as const,
    apiKey: "k",
    modelName: "fixture",
    baseUrl: "http://127.0.0.1:1/v1",
    providerId: "down",
  };
  const reported: ReplyFailure[] = [];
  const agent = new Agent({
    streamFn: createProviderStream(
      offlineConfig,
      undefined,
      undefined,
      (failure) => reported.push(failure),
    ),
    initialState: { model: piModel(offlineConfig) },
  });
  await agent.prompt("Hi");
  assert.deepEqual(reported, [
    { kind: REPLY_FAILURE.offline, providerId: "down" },
  ]);

  const fixture = await providerFixture((_request, response) => {
    response.writeHead(401, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: { message: "bad key" } }));
  });
  try {
    const geminiConfig = {
      provider: "gemini" as const,
      apiKey: "k",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1beta`,
      providerId: "g",
    };
    const seen: ReplyFailure[] = [];
    const gemini = new Agent({
      streamFn: createProviderStream(
        geminiConfig,
        undefined,
        undefined,
        (failure) => seen.push(failure),
      ),
      initialState: { model: piModel(geminiConfig) },
    });
    await gemini.prompt("Hi");
    assert.ok(gemini.state.errorMessage);
    assert.deepEqual(seen, [
      { kind: REPLY_FAILURE.keyRejected, providerId: "g" },
    ]);
  } finally {
    await fixture.close();
  }
});
