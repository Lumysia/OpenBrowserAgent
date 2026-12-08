import assert from "node:assert/strict";
import { test } from "node:test";
import { Agent } from "@earendil-works/pi-agent-core";
import { createProviderStream, piModel } from "../src/background/pi-provider";
import { QUOTA_SCOPE } from "../src/shared/quota-error";
import {
  failureOfResponse,
  REPLY_FAILURE,
  type ReplyFailure,
} from "../src/shared/reply-failure";
import type { ProviderId } from "../src/shared/providers";
import { installChrome } from "./fake-chrome";
import { providerFixture } from "./provider-fixtures";

const NOW = 1_800_000_000_000;

const RECORDED = {
  geminiDailyQuota: {
    error: {
      code: 429,
      message:
        "You exceeded your current quota, please check your plan and billing details.",
      status: "RESOURCE_EXHAUSTED",
      details: [
        {
          "@type": "type.googleapis.com/google.rpc.QuotaFailure",
          violations: [
            {
              quotaMetric:
                "generativelanguage.googleapis.com/generate_content_free_tier_requests",
              quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
              quotaDimensions: { location: "global", model: "model-a" },
              quotaValue: "20",
            },
          ],
        },
        {
          "@type": "type.googleapis.com/google.rpc.RetryInfo",
          retryDelay: "41s",
        },
      ],
    },
  },
  geminiNoAllowance: {
    error: {
      code: 429,
      message: "You exceeded your current quota.",
      status: "RESOURCE_EXHAUSTED",
      details: [
        {
          "@type": "type.googleapis.com/google.rpc.QuotaFailure",
          violations: [
            {
              quotaId: "GenerateContentInputTokensPerModelPerMinute-FreeTier",
              quotaValue: "0",
            },
          ],
        },
      ],
    },
  },
  geminiPerMinute: {
    error: {
      code: 429,
      message: "You exceeded your current quota.",
      status: "RESOURCE_EXHAUSTED",
      details: [
        {
          "@type": "type.googleapis.com/google.rpc.QuotaFailure",
          violations: [
            {
              quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier",
              quotaValue: "15",
            },
          ],
        },
        {
          "@type": "type.googleapis.com/google.rpc.RetryInfo",
          retryDelay: "12s",
        },
      ],
    },
  },
  geminiOverloaded: {
    error: {
      code: 429,
      message: "Resource has been exhausted (e.g. check quota).",
      status: "RESOURCE_EXHAUSTED",
    },
  },
  anthropicLowBalance: {
    type: "error",
    error: {
      type: "invalid_request_error",
      message:
        "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
    },
    request_id: "req_1",
  },
  anthropicBillingError: {
    type: "error",
    error: {
      type: "billing_error",
      message: "There is an issue with your billing or payment information.",
    },
  },
  anthropicBadRequest: {
    type: "error",
    error: {
      type: "invalid_request_error",
      message: "messages.0.content: Input should be a valid string",
    },
  },
};

const provider = { providerId: "p1" };

function failure(status: number, body: unknown) {
  return failureOfResponse(
    { response: { status, headers: {} }, body },
    provider,
    NOW,
  );
}

const CREDIT = {
  kind: REPLY_FAILURE.quota,
  providerId: "p1",
  quota: { scope: QUOTA_SCOPE.credit },
};

test("a Gemini quota that is spent for the day or has no allowance is a quota, a per-minute one stays a rate limit", () => {
  assert.deepEqual(failure(429, RECORDED.geminiDailyQuota), CREDIT);
  assert.deepEqual(failure(429, RECORDED.geminiNoAllowance), CREDIT);
  assert.deepEqual(failure(429, RECORDED.geminiPerMinute), {
    kind: REPLY_FAILURE.rateLimited,
    providerId: "p1",
  });
  assert.equal(
    failure(429, RECORDED.geminiOverloaded)?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(
    failure(503, RECORDED.geminiDailyQuota)?.kind,
    REPLY_FAILURE.unavailable,
  );
});

test("a Gemini quota needs the structured status and violation, not the words around them", () => {
  const { error } = RECORDED.geminiDailyQuota;
  assert.equal(
    failure(429, { error: { ...error, status: "UNAVAILABLE" } })?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(
    failure(429, {
      error: {
        ...error,
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo" }],
      },
    })?.kind,
    REPLY_FAILURE.rateLimited,
  );
  assert.equal(
    failure(429, {
      error: { message: "GenerateRequestsPerDayPerProjectPerModel" },
    })?.kind,
    REPLY_FAILURE.rateLimited,
  );
});

test("an empty Anthropic balance is a credit quota whether it arrives as the documented 402 or as the 400 the API sends today", () => {
  assert.deepEqual(failure(400, RECORDED.anthropicLowBalance), CREDIT);
  assert.deepEqual(failure(402, RECORDED.anthropicBillingError), CREDIT);
  assert.deepEqual(failure(402, undefined), CREDIT);
});

test("other 400 answers are not read as a quota", () => {
  assert.equal(failure(400, RECORDED.anthropicBadRequest), undefined);
  assert.equal(failure(400, undefined), undefined);
  assert.equal(
    failure(400, {
      error: { message: "Your credit balance is too low to access the API." },
    }),
    undefined,
  );
  assert.equal(
    failure(400, {
      error: {
        type: "other_error",
        message: RECORDED.anthropicLowBalance.error.message,
      },
    }),
    undefined,
  );
  assert.equal(
    failure(500, RECORDED.anthropicLowBalance)?.kind,
    REPLY_FAILURE.unavailable,
  );
});

async function failedReply(
  providerId: ProviderId,
  baseUrlPath: string,
  status: number,
  body: unknown,
) {
  const fixture = await providerFixture((_request, response) => {
    response.writeHead(status, {
      "content-type": "application/json",
      "x-should-retry": "false",
    });
    response.end(JSON.stringify(body));
  });
  try {
    const config = {
      provider: providerId,
      apiKey: "fixture",
      modelName: "fixture",
      baseUrl: `${fixture.baseUrl}${baseUrlPath}`,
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
    return reported;
  } finally {
    await fixture.close();
  }
}

test("a Gemini reply that ran out of quota reports the quota, and a per-minute limit reports a rate limit", async () => {
  installChrome();
  assert.deepEqual(
    await failedReply("gemini", "/v1beta", 429, RECORDED.geminiDailyQuota),
    [CREDIT],
  );
  assert.deepEqual(
    await failedReply("gemini", "/v1beta", 429, RECORDED.geminiPerMinute),
    [{ kind: REPLY_FAILURE.rateLimited, providerId: "p1" }],
  );
});

test("an Anthropic reply with an empty balance reports the quota", async () => {
  installChrome();
  assert.deepEqual(
    await failedReply("anthropic", "", 400, RECORDED.anthropicLowBalance),
    [CREDIT],
  );
  assert.deepEqual(
    await failedReply("anthropic", "", 402, RECORDED.anthropicBillingError),
    [CREDIT],
  );
  assert.deepEqual(
    await failedReply("anthropic", "", 400, RECORDED.anthropicBadRequest),
    [],
  );
});
