import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { listModels } from "../src/background/provider-requests";
import {
  MODEL_LIST_MAX_PAGES,
  modelListRequest,
  parseModelList,
} from "../src/shared/provider-model-list";
import { piCatalogModels } from "../src/shared/provider-catalog";
import {
  PROVIDER_TYPES,
  providerBaseUrlOptions,
  providerModelList,
  providerType,
} from "../src/shared/providers";
import { ProviderConsentError } from "../src/shared/user-errors";
import { installChrome } from "./fake-chrome";

beforeEach(() => {
  installChrome();
});
afterEach(() => mock.restoreAll());

test("OpenAI-compatible endpoints list models at /models with a bearer key", () => {
  assert.deepEqual(
    modelListRequest("openai", {
      baseUrl: "https://proxy.example/v1/",
      apiKey: "sk-1",
    }),
    {
      url: "https://proxy.example/v1/models",
      headers: { authorization: "Bearer sk-1" },
    },
  );
  assert.deepEqual(modelListRequest("openai", {}), {
    url: "https://api.openai.com/v1/models",
    headers: {},
  });
  assert.deepEqual(
    parseModelList("openai", {
      data: [
        { id: "gpt-a", context_length: 128000 },
        { name: "named" },
        { object: "model" },
      ],
    }),
    [
      { name: "gpt-a", contextLength: 128000 },
      { name: "named", contextLength: undefined },
    ],
  );
  assert.deepEqual(
    parseModelList("openai", { models: ["a", "b"] }).map((model) => model.name),
    ["a", "b"],
  );
  assert.deepEqual(parseModelList("openai", { error: "nope" }), []);
});

test("Anthropic-compatible endpoints list models with its version and key headers", () => {
  assert.deepEqual(
    modelListRequest("anthropic", {
      baseUrl: "https://api.anthropic.com/v1",
      apiKey: "key",
    }),
    {
      url: "https://api.anthropic.com/v1/models?limit=1000",
      headers: { "anthropic-version": "2023-06-01", "x-api-key": "key" },
    },
  );
  assert.deepEqual(
    parseModelList("anthropic", {
      data: [
        { id: "claude-x", display_name: "Claude X", type: "model" },
        { id: "claude-y" },
      ],
    }),
    [
      { name: "claude-x", label: "Claude X", contextLength: undefined },
      { name: "claude-y", label: "claude-y", contextLength: undefined },
    ],
  );
});

test("Gemini lists the models that generate content, with the key in a header", () => {
  assert.deepEqual(modelListRequest("gemini", { apiKey: "g" }), {
    url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    headers: { "x-goog-api-key": "g" },
  });
  assert.deepEqual(
    parseModelList("gemini", {
      models: [
        {
          name: "models/gemini-x",
          displayName: "Gemini X",
          inputTokenLimit: 1048576,
          supportedGenerationMethods: ["generateContent", "countTokens"],
        },
        {
          name: "models/embedding",
          supportedGenerationMethods: ["embedContent"],
        },
      ],
    }),
    [{ name: "gemini-x", label: "Gemini X", contextLength: 1048576 }],
  );
});

test("Ollama lists models in its own API at the server's root, without a key", () => {
  assert.equal(providerModelList("ollama"), "ollama");
  assert.deepEqual(
    modelListRequest("ollama", {
      baseUrl: "http://localhost:11434/",
      apiKey: "ignored",
    }),
    { url: "http://localhost:11434/api/tags", headers: {} },
  );
  assert.deepEqual(
    parseModelList("ollama", {
      models: [{ name: "llama3:8b", model: "llama3:8b" }, {}],
    }),
    [{ name: "llama3:8b" }],
  );
});

test("every type lists its models one known way, and offers its default base URL first", () => {
  for (const type of PROVIDER_TYPES) {
    assert.ok(providerModelList(type), type);
    const options = providerBaseUrlOptions(type);
    if (options.length)
      assert.equal(options[0], providerType(type).defaultBaseUrl);
  }
  assert.deepEqual(providerBaseUrlOptions("openai"), []);
});

test("the list Sign in with ChatGPT serves names its models by slug and hides the unlisted", () => {
  assert.deepEqual(
    parseModelList("openai", {
      models: [
        { slug: "gpt-a", display_name: "GPT A", visibility: "list" },
        { slug: "gpt-hidden", display_name: "Hidden", visibility: "hide" },
        { slug: "gpt-b", visibility: "list", context_window: 272000 },
        { slug: "gpt-c" },
        { display_name: "No identifier", visibility: "list" },
      ],
    }),
    [
      { name: "gpt-a", label: "GPT A", contextLength: undefined },
      { name: "gpt-b", contextLength: 272000 },
      { name: "gpt-c", contextLength: undefined },
    ],
  );
});

test("listing models names them after the provider and needs its permission", async () => {
  const fetch = mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [{ id: "m1" }, { id: "m2", context_length: 8192 }] }),
  );
  const models = await listModels({
    providerId: "local",
    config: {
      type: "openai",
      label: "Box",
      baseUrl: "http://127.0.0.1:9/v1",
      apiKey: "k",
    },
  });
  assert.deepEqual(models, [
    { id: "local:m1", name: "m1", displayName: "Box / m1" },
    {
      id: "local:m2",
      name: "m2",
      displayName: "Box / m2",
      contextLength: 8192,
    },
  ]);
  const [url, init] = fetch.mock.calls[0].arguments;
  assert.equal(url, "http://127.0.0.1:9/v1/models");
  assert.deepEqual(init?.headers, { authorization: "Bearer k" });

  await assert.rejects(
    listModels({
      providerId: "remote",
      config: { type: "openai", baseUrl: "https://remote.example/v1" },
    }),
    ProviderConsentError,
  );
  assert.equal(fetch.mock.callCount(), 1);
});

test("a ChatGPT plan sign-in has no models endpoint, so it lists its plan's catalog without asking the API", async () => {
  const fetch = mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [{ id: "served-only-model" }] }),
  );
  const models = await listModels({
    providerId: "chatgpt-1",
    config: {
      type: "openai",
      catalog: "openai",
      signIn: "chatgpt",
      consent: { host: "api.openai.com", grantedAt: 1 },
    },
  });
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(
    models.map((model) => model.name),
    piCatalogModels("openai-codex").map((model) => model.id),
  );
  assert.ok(models.every((model) => model.id === `chatgpt-1:${model.name}`));
});

test("a listed model takes its display name from the catalog when the server gives none", async () => {
  mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [{ id: "gpt-4.1" }, { id: "my-private-model" }] }),
  );
  const models = await listModels({
    providerId: "openai-1",
    config: {
      type: "openai",
      catalog: "openai",
      apiKey: "sk-1",
      consent: { host: "api.openai.com", grantedAt: 1 },
    },
  });
  assert.match(models[0].displayName || "", /GPT-4\.1$/);
  assert.match(models[1].displayName || "", /my-private-model$/);
});

test("a failed listing reports the server's answer, or its status", async () => {
  const config = { type: "ollama" as const, baseUrl: "http://127.0.0.1:9" };
  mock.method(
    globalThis,
    "fetch",
    async () => new Response("model store offline", { status: 503 }),
  );
  await assert.rejects(listModels({ providerId: "o", config }), {
    message: "model store offline",
  });
  mock.restoreAll();
  mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 401 }),
  );
  await assert.rejects(listModels({ providerId: "o", config }), {
    message: "HTTP 401",
  });
});

test("Anthropic and Gemini lists are read to their last page", async () => {
  const pages: Record<string, unknown> = {
    "https://api.anthropic.com/v1/models?limit=1000": {
      data: [{ id: "a1" }],
      has_more: true,
      last_id: "a1",
    },
    "https://api.anthropic.com/v1/models?limit=1000&after_id=a1": {
      data: [{ id: "a2" }],
      has_more: false,
      last_id: "a2",
    },
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000": {
      models: [gemini("g1")],
      nextPageToken: "next",
    },
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&pageToken=next":
      { models: [gemini("g2")] },
  };
  const fetch = mock.method(globalThis, "fetch", async (url: string) =>
    Response.json(pages[url]),
  );
  const names = async (type: "anthropic" | "gemini") =>
    (
      await listModels({
        providerId: type,
        config: {
          type,
          apiKey: "k",
          consent: {
            host:
              type === "anthropic"
                ? "api.anthropic.com"
                : "generativelanguage.googleapis.com",
            grantedAt: 1,
          },
        },
      })
    ).map((model) => model.name);
  assert.deepEqual(await names("anthropic"), ["a1", "a2"]);
  assert.deepEqual(await names("gemini"), ["g1", "g2"]);
  assert.equal(fetch.mock.callCount(), 4);
});

test("a list that never ends stops after the page cap", async () => {
  const fetch = mock.method(globalThis, "fetch", async () =>
    Response.json({ models: [gemini("g")], nextPageToken: "again" }),
  );
  const models = await listModels({
    providerId: "gemini",
    config: {
      type: "gemini",
      apiKey: "k",
      consent: { host: "generativelanguage.googleapis.com", grantedAt: 1 },
    },
  });
  assert.deepEqual(
    models.map((model) => model.name),
    ["g"],
  );
  assert.equal(fetch.mock.callCount(), MODEL_LIST_MAX_PAGES);
});

function gemini(name: string) {
  return {
    name: `models/${name}`,
    supportedGenerationMethods: ["generateContent"],
  };
}

test("the reasoning levels a list reports are read from the fields servers use", () => {
  const supported = { supported: true };
  const data = [
    { id: "a", reasoning_levels: ["high", "low", "ultra"] },
    { id: "b", supported_reasoning_levels: [{ effort: "max" }, "none"] },
    { id: "c", reasoning_effort_levels: ["medium"] },
    { id: "d", reasoning: { supported_efforts: ["xhigh", "minimal"] } },
    { id: "e", capabilities: { supports: { reasoning_effort: ["low"] } } },
    { id: "f", reasoning: true },
    { id: "g", reasoning: { supported_efforts: null } },
    { id: "h", supported_reasoning_levels: [] },
  ];
  assert.deepEqual(
    parseModelList("openai", { data }).map(
      (model) => "reasoningLevels" in model && model.reasoningLevels,
    ),
    [
      ["low", "high"],
      ["off", "max"],
      ["medium"],
      ["minimal", "xhigh"],
      ["low"],
      false,
      false,
      false,
    ],
  );
  const [claude, older] = parseModelList("anthropic", {
    data: [
      {
        id: "claude",
        capabilities: {
          effort: {
            supported: true,
            low: supported,
            max: supported,
            xhigh: null,
          },
        },
      },
      {
        id: "older",
        capabilities: {
          effort: { supported: false, low: { supported: false } },
        },
      },
    ],
  });
  assert.deepEqual("reasoningLevels" in claude && claude.reasoningLevels, [
    "low",
    "max",
  ]);
  assert.equal("reasoningLevels" in older, false);
});
