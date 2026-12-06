import assert from "node:assert/strict";
import { test } from "node:test";
import { Agent } from "@earendil-works/pi-agent-core";
import { createProviderStream, piModel } from "../src/background/pi-provider";
import { formatUpcomingTime } from "../src/shared/format";
import { QUOTA_SCOPE } from "../src/shared/quota-error";
import {
  failureOfResponse,
  normalizeReplyFailure,
  REPLY_FAILURE,
  type ReplyFailure,
} from "../src/shared/reply-failure";
import { saveProviderCredential } from "../src/shared/sign-in/tokens";
import { installChrome } from "./fake-chrome";
import { providerFixture } from "./provider-fixtures";

const NOW = 1_800_000_000_000;
const RESETS_AT_SECONDS = NOW / 1000 + 5 * 3600;

const RECORDED = {
  openaiInsufficientQuota: {
    error: {
      message:
        "You exceeded your current quota, please check your plan and billing details.",
      type: "insufficient_quota",
      param: null,
      code: "insufficient_quota",
    },
  },
  openaiRateLimit: {
    error: {
      message: "Rate limit reached for gpt-4o in organization org-x on RPM.",
      type: "requests",
      param: null,
      code: "rate_limit_exceeded",
    },
  },
  chatgptUsageLimit: {
    error: {
      type: "usage_limit_reached",
      message: "The usage limit has been reached",
      plan_type: "plus",
      resets_at: RESETS_AT_SECONDS,
      resets_in_seconds: 18000,
    },
  },
  chatgptUsageLimitCoded: {
    error: {
      code: "usage_limit_reached",
      message: "The usage limit has been reached",
      plan_type: "pro",
      resets_in_seconds: 5400,
    },
  },
  chatgptUsageLimitPastThenSeconds: {
    error: {
      type: "usage_limit_reached",
      message: "The usage limit has been reached",
      resets_at: NOW / 1000 - 60,
      resets_in_seconds: 600,
    },
  },
  chatgptUsageLimitPast: {
    error: {
      type: "usage_limit_reached",
      message: "The usage limit has been reached",
      resets_at: NOW / 1000 - 60,
    },
  },
  chatgptSharedLimit: {
    error: {
      message: "Usage limit exceeded",
      type: "invalid_request_error",
      code: "subscription_sharing_usage_limit_exceeded",
    },
  },
  chatgptWorkspaceLimit: {
    error: {
      message: "Workspace usage limit exceeded",
      type: "invalid_request_error",
      code: "subscription_sharing_workplace_individual_usage_limit_exceeded",
    },
  },
  openrouterNoCredits: {
    error: {
      code: 402,
      message:
        "Insufficient credits. Add more using https://openrouter.ai/credits",
    },
  },
  deepseekNoBalance: {
    error: {
      message: "Insufficient Balance",
      type: "unknown_error",
      param: null,
      code: "invalid_request_error",
    },
  },
  zaiPlanLimit: {
    error: {
      code: "1308",
      message:
        "Usage limit reached for 5 hour. Your limit will reset at 2026-12-06 03:00:00",
    },
  },
  anthropicRateLimit: {
    type: "error",
    error: {
      type: "rate_limit_error",
      message: "This request would exceed the rate limit",
    },
  },
  wordsOnly: {
    error: { message: "You exceeded your current quota. insufficient_quota" },
  },
};

const provider = { providerId: "p1" };

function failure(status: number, body: unknown, headers = {}) {
  return failureOfResponse(
    { response: { status, headers }, body },
    provider,
    NOW,
  );
}

test("an exhausted credit or quota is told from rate limiting by status and error code", () => {
  for (const [status, body] of [
    [429, RECORDED.openaiInsufficientQuota],
    [402, RECORDED.openrouterNoCredits],
    [402, RECORDED.deepseekNoBalance],
    [402, undefined],
  ] as const)
    assert.deepEqual(failure(status, body), {
      kind: REPLY_FAILURE.quota,
      providerId: "p1",
      quota: { scope: QUOTA_SCOPE.credit },
    });
  assert.deepEqual(failure(429, RECORDED.zaiPlanLimit), {
    kind: REPLY_FAILURE.quota,
    providerId: "p1",
    quota: { scope: QUOTA_SCOPE.plan },
  });
});

test("a plan's usage limit keeps the reset time the response gives", () => {
  assert.deepEqual(failure(429, RECORDED.chatgptUsageLimit), {
    kind: REPLY_FAILURE.quota,
    providerId: "p1",
    quota: { scope: QUOTA_SCOPE.plan, resetsAt: RESETS_AT_SECONDS * 1000 },
  });
  assert.deepEqual(failure(429, RECORDED.chatgptUsageLimitCoded)?.quota, {
    scope: QUOTA_SCOPE.plan,
    resetsAt: NOW + 5400 * 1000,
  });
  assert.deepEqual(
    failure(429, RECORDED.chatgptUsageLimitPastThenSeconds)?.quota,
    { scope: QUOTA_SCOPE.plan, resetsAt: NOW + 600_000 },
  );
  assert.deepEqual(failure(429, { error: "usage_limit_reached" })?.quota, {
    scope: QUOTA_SCOPE.plan,
  });
  assert.deepEqual(failure(429, RECORDED.chatgptUsageLimitPast)?.quota, {
    scope: QUOTA_SCOPE.plan,
  });
  assert.deepEqual(failure(429, RECORDED.chatgptSharedLimit)?.quota, {
    scope: QUOTA_SCOPE.plan,
  });
  assert.deepEqual(failure(429, RECORDED.chatgptWorkspaceLimit)?.quota, {
    scope: QUOTA_SCOPE.workspace,
  });
});

test("only an error code makes a limit a quota: plain rate limits, loose words and other statuses stay as they were", () => {
  assert.deepEqual(
    failure(429, RECORDED.openaiRateLimit, { "retry-after": "30" }),
    {
      kind: REPLY_FAILURE.rateLimited,
      providerId: "p1",
      retryAt: NOW + 30_000,
    },
  );
  assert.equal(
    failure(429, RECORDED.anthropicRateLimit)?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(
    failure(429, RECORDED.wordsOnly)?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(
    failure(429, "<html>busy</html>")?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(failure(429, undefined)?.kind, REPLY_FAILURE.rateLimited);
  assert.equal(
    failure(403, RECORDED.wordsOnly)?.kind,
    REPLY_FAILURE.keyRejected,
  );
  assert.equal(
    failure(503, RECORDED.openaiInsufficientQuota)?.kind,
    REPLY_FAILURE.unavailable,
  );
  assert.equal(failure(400, RECORDED.openaiInsufficientQuota), undefined);
  assert.deepEqual(
    failureOfResponse(
      {
        response: { status: 401, headers: {} },
        body: RECORDED.chatgptUsageLimit,
      },
      { providerId: "p1", signIn: "chatgpt" },
      NOW,
    ),
    { kind: REPLY_FAILURE.signIn, signIn: "chatgpt", providerId: "p1" },
  );
});

test("a quota failure is read back from storage and junk in it is dropped", () => {
  const stored: ReplyFailure = {
    kind: REPLY_FAILURE.quota,
    providerId: "p1",
    signIn: "chatgpt",
    quota: { scope: QUOTA_SCOPE.plan, resetsAt: NOW },
  };
  assert.deepEqual(
    normalizeReplyFailure(JSON.parse(JSON.stringify(stored))),
    stored,
  );
  assert.equal(
    normalizeReplyFailure({
      kind: "quota",
      quota: { scope: "elsewhere", resetsAt: "soon" },
    }),
    undefined,
  );
  assert.equal(normalizeReplyFailure({ kind: "quota" }), undefined);
  assert.deepEqual(
    normalizeReplyFailure({
      kind: "quota",
      quota: { scope: "credit", resetsAt: "soon" },
    }),
    { kind: "quota", quota: { scope: "credit" } },
  );
});

test("a reset time shows the day only when it is not today", () => {
  const sameDay = new Date(2026, 11, 5, 9, 0).getTime();
  const later = new Date(2026, 11, 5, 21, 30).getTime();
  const nextWeek = new Date(2026, 11, 12, 8, 15).getTime();
  assert.equal(
    formatUpcomingTime("en-US", later, sameDay),
    new Intl.DateTimeFormat("en-US", { timeStyle: "short" }).format(later),
  );
  assert.equal(
    formatUpcomingTime("en-US", nextWeek, sameDay),
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(nextWeek),
  );
});

async function failedReply(
  status: number,
  body: string,
  extra: { providerId?: string; signIn?: "chatgpt" } = {},
) {
  const fixture = await providerFixture((_request, response) => {
    response.writeHead(status, {
      "content-type": "application/json",
      "x-should-retry": "false",
    });
    response.end(body);
  });
  try {
    const config = {
      provider: "openai" as const,
      apiKey: extra.signIn ? "" : "fixture",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1`,
      providerId: "p1",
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
    return reported;
  } finally {
    await fixture.close();
  }
}

test("a provider's real 429 and 402 answers are read as a quota or a rate limit", async () => {
  installChrome();
  assert.deepEqual(
    await failedReply(429, JSON.stringify(RECORDED.openaiInsufficientQuota)),
    [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "p1",
        quota: { scope: QUOTA_SCOPE.credit },
      },
    ],
  );
  assert.deepEqual(
    await failedReply(402, JSON.stringify(RECORDED.openrouterNoCredits)),
    [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "p1",
        quota: { scope: QUOTA_SCOPE.credit },
      },
    ],
  );
  assert.deepEqual(
    await failedReply(429, JSON.stringify(RECORDED.openaiRateLimit)),
    [{ kind: REPLY_FAILURE.rateLimited, providerId: "p1" }],
  );
  assert.deepEqual(await failedReply(429, "<html>Too many requests</html>"), [
    { kind: REPLY_FAILURE.rateLimited, providerId: "p1" },
  ]);
  assert.deepEqual(
    await failedReply(
      429,
      JSON.stringify({
        padding: "x".repeat(40_000),
        error: { code: "insufficient_quota" },
      }),
    ),
    [{ kind: REPLY_FAILURE.rateLimited, providerId: "p1" }],
  );
});

test("a signed-in plan that ran out reports the plan, with its reset time only when the response gives one", async () => {
  installChrome();
  await saveProviderCredential("p1", {
    signIn: "chatgpt",
    access: "access",
    refresh: "refresh",
    expires: Date.now() + 3_600_000,
    clientId: "client",
  });
  const resetsAt = Math.floor(Date.now() / 1000) + 7200;
  assert.deepEqual(
    await failedReply(429, JSON.stringify(RECORDED.chatgptSharedLimit), {
      signIn: "chatgpt",
    }),
    [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "p1",
        signIn: "chatgpt",
        quota: { scope: QUOTA_SCOPE.plan },
      },
    ],
  );
  assert.deepEqual(
    await failedReply(
      429,
      JSON.stringify({
        error: {
          type: "usage_limit_reached",
          plan_type: "plus",
          resets_at: resetsAt,
        },
      }),
      { signIn: "chatgpt" },
    ),
    [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "p1",
        signIn: "chatgpt",
        quota: { scope: QUOTA_SCOPE.plan, resetsAt: resetsAt * 1000 },
      },
    ],
  );
});

test("when the SDK retries a 429, the last answer's body decides", async () => {
  installChrome();
  let answered = 0;
  const fixture = await providerFixture((_request, response) => {
    answered += 1;
    response.writeHead(429, {
      "content-type": "application/json",
      "retry-after-ms": "1",
    });
    response.end(
      JSON.stringify(
        answered === 1
          ? RECORDED.openaiRateLimit
          : RECORDED.openaiInsufficientQuota,
      ),
    );
  });
  try {
    const config = {
      provider: "openai" as const,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1`,
      providerId: "p1",
    };
    const reported: ReplyFailure[] = [];
    const agent = new Agent({
      streamFn: createProviderStream(config, undefined, undefined, (failure) =>
        reported.push(failure),
      ),
      initialState: { model: piModel(config) },
    });
    await agent.prompt("Hi");
    assert.ok(answered >= 2);
    assert.deepEqual(reported, [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "p1",
        quota: { scope: QUOTA_SCOPE.credit },
      },
    ]);
  } finally {
    await fixture.close();
  }
});

test("a 429 body from an Anthropic-style endpoint is read through the same fetch spy", async () => {
  installChrome();
  const fixture = await providerFixture((_request, response) => {
    response.writeHead(429, {
      "content-type": "application/json",
      "x-should-retry": "false",
    });
    response.end(JSON.stringify(RECORDED.openaiInsufficientQuota));
  });
  try {
    const config = {
      provider: "anthropic" as const,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: fixture.baseUrl,
      providerId: "claude",
    };
    const reported: ReplyFailure[] = [];
    const agent = new Agent({
      streamFn: createProviderStream(config, undefined, undefined, (failure) =>
        reported.push(failure),
      ),
      initialState: { model: piModel(config) },
    });
    await agent.prompt("Hi");
    assert.deepEqual(reported, [
      {
        kind: REPLY_FAILURE.quota,
        providerId: "claude",
        quota: { scope: QUOTA_SCOPE.credit },
      },
    ]);
  } finally {
    await fixture.close();
  }
});

test("when the last attempt cannot connect, the earlier 429 does not decide", async () => {
  installChrome();
  let answered = 0;
  const fixture = await providerFixture((_request, response) => {
    answered += 1;
    if (answered > 1) return response.socket?.destroy();
    response.writeHead(429, {
      "content-type": "application/json",
      "retry-after-ms": "1",
    });
    response.end(JSON.stringify(RECORDED.openaiRateLimit));
  });
  try {
    const config = {
      provider: "openai" as const,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}/v1`,
      providerId: "p1",
    };
    const reported: ReplyFailure[] = [];
    const agent = new Agent({
      streamFn: createProviderStream(config, undefined, undefined, (failure) =>
        reported.push(failure),
      ),
      initialState: { model: piModel(config) },
    });
    await agent.prompt("Hi");
    assert.ok(answered >= 2);
    assert.deepEqual(reported, [
      { kind: REPLY_FAILURE.offline, providerId: "p1" },
    ]);
  } finally {
    await fixture.close();
  }
});

test("a connection that failed is offline even when an earlier answer was seen", () => {
  assert.deepEqual(
    failureOfResponse(
      { response: { status: 429, headers: {} }, unreachable: true },
      provider,
      NOW,
    ),
    { kind: REPLY_FAILURE.offline, providerId: "p1" },
  );
});
