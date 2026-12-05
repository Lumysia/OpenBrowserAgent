import assert from "node:assert/strict";
import { test } from "node:test";
import {
  piModel,
  requestText,
  type ProviderModel,
} from "../src/background/pi-provider";
import { requestThinking } from "../src/background/request-thinking";
import type { ProviderId } from "../src/shared/providers";
import type { ThinkingLevel } from "@earendil-works/pi-ai";
import type { ReasoningEffort } from "../src/shared/reasoning";
import { installChrome } from "./fake-chrome";
import {
  providerFixture,
  reply,
  type FixtureRequest,
} from "./provider-fixtures";

type Handler = Parameters<typeof providerFixture>[0];

const ok: Handler = (request, response) =>
  reply(response, request.protocol, { text: "OK" });

type Target = ProviderId | { provider: ProviderId; catalog: string };

const DEEPSEEK: Target = { provider: "openai", catalog: "deepseek" };

async function requests(
  target: Target,
  modelName: string,
  effort: ReasoningEffort,
  handle: Handler = ok,
  ref?: ProviderModel["ref"],
  thinkingLevels?: ThinkingLevel[],
): Promise<FixtureRequest[]> {
  const fixture = await providerFixture(handle);
  try {
    const { provider, catalog } =
      typeof target === "string"
        ? { provider: target, catalog: undefined }
        : target;
    const model: ProviderModel = {
      provider,
      catalog,
      apiKey: "fixture",
      modelName,
      baseUrl: `${fixture.baseUrl}${provider === "gemini" ? "/v1beta" : "/v1"}`,
      ref,
      thinkingLevels,
    };
    await requestText(model, { prompt: "Hi" }, { reasoning: effort });
    return fixture.requests;
  } finally {
    await fixture.close();
  }
}

const first = async (...args: Parameters<typeof requests>) =>
  (await requests(...args))[0];

const DECLARED: ThinkingLevel[] = ["low", "medium", "high"];

test("at the default effort, a request asks only to see the model's own thinking", async () => {
  assert.deepEqual(
    (await first("gemini", "gemini-3-flash-preview", "default")).body
      .generationConfig.thinkingConfig,
    { includeThoughts: true },
  );
  const thinksByDefault = await first(
    "anthropic",
    "claude-sonnet-5-5",
    "default",
  );
  assert.equal(thinksByDefault.body.thinking.type, "adaptive");
  assert.equal(thinksByDefault.body.thinking.display, "summarized");
  for (const modelName of ["claude-opus-4-8", "fixture"])
    assert.equal(
      (await first("anthropic", modelName, "default")).body.thinking,
      undefined,
      modelName,
    );
});

test("the user's effort reaches every API in its own fields", async () => {
  const adaptive = await first("anthropic", "claude-opus-4-8", "medium");
  assert.deepEqual(adaptive.body.thinking, {
    type: "adaptive",
    display: "summarized",
  });
  assert.deepEqual(adaptive.body.output_config, { effort: "medium" });

  const budget = await first(
    "anthropic",
    "fixture",
    "high",
    ok,
    undefined,
    DECLARED,
  );
  assert.equal(budget.body.thinking.type, "enabled");
  assert.ok(budget.body.thinking.budget_tokens > 0);
  assert.match(String(budget.headers["anthropic-beta"]), /interleaved/);

  const gemini = (await first("gemini", "gemini-3-flash-preview", "low")).body
    .generationConfig.thinkingConfig;
  assert.deepEqual(gemini, { includeThoughts: true, thinkingLevel: "LOW" });

  const responses = (
    await first("openai-responses", "fixture", "low", ok, undefined, DECLARED)
  ).body;
  assert.deepEqual(responses.reasoning, { effort: "low", summary: "auto" });
  assert.deepEqual(responses.include, ["reasoning.encrypted_content"]);
});

test("a 400 naming a thinking field retries once without them, and is remembered", async () => {
  installChrome();
  const ref = { key: "fixture-thinking", config: "1" };
  const handle: Handler = (request, response, all) =>
    request.body.generationConfig?.thinkingConfig
      ? response.writeHead(400, { "Content-Type": "application/json" }).end(
          JSON.stringify({
            error: {
              code: 400,
              message:
                "Invalid JSON payload: thinkingConfig.includeThoughts is not supported",
              status: "INVALID_ARGUMENT",
            },
          }),
        )
      : ok(request, response, all);
  const refused = await requests("gemini", "fixture", "default", handle, ref);
  assert.equal(refused.length, 2);
  assert.equal(refused[1].body.generationConfig?.thinkingConfig, undefined);
  const later = await requests("gemini", "fixture", "default", handle, ref);
  assert.equal(later.length, 1);
  assert.equal(later[0].body.generationConfig?.thinkingConfig, undefined);
});

test("a model with no known levels is asked nothing for the stored effort", async () => {
  const anthropic = await first("anthropic", "fixture", "high");
  assert.equal(anthropic.body.thinking, undefined);
  assert.equal(anthropic.body.output_config, undefined);
  const gemini = await first("gemini", "fixture", "high");
  assert.deepEqual(gemini.body.generationConfig.thinkingConfig, {
    includeThoughts: true,
  });
  const responses = await first("openai-responses", "fixture", "high");
  assert.deepEqual(responses.body.reasoning, { summary: "auto" });
  assert.equal(
    responses.body.input.some(
      (item: { type: string }) => item.type === "configuration_update",
    ),
    false,
  );
  const chat = await first("openai", "fixture", "high");
  assert.equal(chat.body.reasoning_effort, undefined);
});

test("a stored effort the model lacks is sent as the nearest level it has", async () => {
  for (const [stored, sent] of [
    ["low", "high"],
    ["medium", "high"],
    ["high", "high"],
    ["xhigh", "max"],
  ] as const)
    assert.equal(
      (await first(DEEPSEEK, "deepseek-v4-pro", stored)).body.reasoning_effort,
      sent,
      stored,
    );
  const responses = (await first("openai-responses", "gpt-6.1-sol", "minimal"))
    .body;
  assert.deepEqual(
    responses.input.filter(
      (item: { type: string }) => item.type === "configuration_update",
    ),
    [{ type: "configuration_update", reasoning: { effort: "low" } }],
  );
});

test("levels declared for a model are the only ones sent", async () => {
  const declared: ThinkingLevel[] = ["low", "xhigh"];
  const request = await first(
    "openai-responses",
    "fixture",
    "high",
    ok,
    undefined,
    declared,
  );
  assert.deepEqual(
    request.body.input.filter(
      (item: { type: string }) => item.type === "configuration_update",
    ),
    [],
  );
  assert.equal(request.body.reasoning.effort, "xhigh");
});

test("a custom host gets the effort the user declared levels for, whatever its address", () => {
  for (const baseUrl of [
    "https://api.x.ai/v1",
    "https://api.together.xyz/v1",
    "http://localhost:11434/v1",
  ]) {
    const config: ProviderModel = {
      provider: "openai",
      apiKey: "",
      baseUrl,
      modelName: "custom",
      thinkingLevels: DECLARED,
    };
    const thinking = requestThinking(config, piModel(config), "high");
    assert.equal(thinking?.level, "high", baseUrl);
    assert.deepEqual(
      (thinking?.model.compat as { supportsReasoningEffort?: boolean })
        .supportsReasoningEffort,
      true,
      baseUrl,
    );
  }
});
