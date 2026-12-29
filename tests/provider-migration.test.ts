import assert from "node:assert/strict";
import { test } from "node:test";
import { piModel } from "../src/background/pi-provider";
import { withCatalogBaseUrl } from "../src/shared/provider-catalog";
import {
  createProviderConfig,
  normalizeProviderState,
  providerUntouched,
} from "../src/shared/provider-instances";
import { providerHost } from "../src/shared/provider-host";
import { providerThinkingSwitch } from "../src/shared/thinking-switch";
import type { ProviderConfig, ProviderState } from "../src/shared/types";
import stored030 from "./fixtures/provider-state-0.3.0.json" with { type: "json" };

const written030 = stored030 as unknown as ProviderState;

const MIGRATED = {
  openai: ["openai", undefined, "https://api.openai.com/v1"],
  "openai-responses": [
    "openai-responses",
    undefined,
    "https://api.openai.com/v1",
  ],
  anthropic: ["anthropic", undefined, "https://api.anthropic.com/v1"],
  ollama: ["ollama", undefined, "http://localhost:11434"],
  gemini: ["gemini", "google", undefined],
  deepseek: ["openai", "deepseek", "https://api.deepseek.com/v1"],
  "deepseek-2": ["openai", "deepseek", "https://llm.proxy.example/v1"],
  openrouter: ["openai", "openrouter", "https://openrouter.ai/api/v1"],
  "openrouter-bare": ["openai", "openrouter", "https://openrouter.ai/api/v1"],
  aihubmix: ["openai", undefined, "https://aihubmix.com/v1"],
  glm: ["openai", "zai", "https://api.z.ai/api/paas/v4"],
  "glm-2": ["openai", "zai", "https://open.bigmodel.cn/api/paas/v4"],
  aigateway: ["openai", undefined, "https://api.ai-gateway.workers.dev/v1"],
  minimax: ["openai", "minimax", "https://api.minimax.io/v1"],
  "minimax-2": ["openai", "minimax", "https://api.minimaxi.com/v1"],
} as const;

const SENT_BY_030: Record<string, [string, string]> = {
  openai: ["openai-completions", "https://api.openai.com/v1"],
  "openai-responses": ["openai-responses", "https://api.openai.com/v1"],
  anthropic: ["anthropic-messages", "https://api.anthropic.com/v1"],
  ollama: ["openai-completions", "http://localhost:11434/v1"],
  gemini: [
    "google-generative-ai",
    "https://generativelanguage.googleapis.com/v1beta",
  ],
  deepseek: ["openai-completions", "https://api.deepseek.com/v1"],
  openrouter: ["openai-completions", "https://openrouter.ai/api/v1"],
  aihubmix: ["openai-completions", "https://aihubmix.com/v1"],
  glm: ["openai-completions", "https://api.z.ai/api/paas/v4"],
  aigateway: ["openai-completions", "https://api.ai-gateway.workers.dev/v1"],
  minimax: ["openai-completions", "https://api.minimax.io/v1"],
};

const storedConsent = (config: object): { host: string } | undefined =>
  Reflect.get(config, "consent");

const migrated = () => normalizeProviderState(structuredClone(written030));

test("every provider 0.3.0 wrote is still there, with its key, models, label and permission", () => {
  const state = migrated();
  assert.deepEqual(Object.keys(state), Object.keys(written030));
  for (const [id, before] of Object.entries(written030)) {
    const after = state[id];
    assert.equal(after.id, id);
    assert.equal(after.apiKey, before.apiKey, id);
    assert.deepEqual(after.models ?? [], before.models ?? [], id);
    assert.deepEqual(storedConsent(after), storedConsent(before), id);
    assert.equal(after.thinkingSwitch, before.thinkingSwitch, id);
    if (before.label) assert.equal(after.label, before.label, id);
  }
});

test("the services 0.3.0 named become the matching catalog entry, or a plain compatible one", () => {
  const state = migrated();
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(state).map(([id, { type, catalog, baseUrl }]) => [
        id,
        [type, catalog, baseUrl],
      ]),
    ),
    MIGRATED,
  );
  assert.equal(state["openrouter-bare"].label, "OpenRouter");
  assert.equal(state.gemini.label, "Gemini-compatible");
});

test("a migrated provider sends the same API at the same address as in 0.3.0", () => {
  const state = migrated();
  for (const [id, [api, baseUrl]] of Object.entries(SENT_BY_030)) {
    const config = withCatalogBaseUrl(state[id]);
    const model = piModel({
      provider: config.type ?? "openai",
      catalog: config.catalog,
      apiKey: "",
      baseUrl: config.baseUrl ?? "",
      modelName: config.models?.[0].name ?? "",
    });
    assert.deepEqual([model.api, model.baseUrl], [api, baseUrl], id);
  }
});

test("a migrated provider's address names the host 0.3.0 stored permission for", () => {
  const state = migrated();
  for (const [id, config] of Object.entries(state)) {
    const consent = storedConsent(config);
    if (!consent) continue;
    assert.equal(
      providerHost(withCatalogBaseUrl(config)).host,
      consent.host,
      id,
    );
  }
});

test("a thinking switch is kept where the form still offers it", () => {
  const state = migrated();
  assert.equal(providerThinkingSwitch(state["minimax-2"]), "auto");
  assert.equal(
    providerThinkingSwitch({ ...state.aihubmix, thinkingSwitch: "none" }),
    "none",
  );
});

test("a provider id that names a type, stored with nothing else, still migrates", () => {
  const state = normalizeProviderState({
    deepseek: { apiKey: "k1" },
    glm: { apiKey: "k2" },
    gemini: { apiKey: "k3" },
    openrouter: { apiKey: "k4" },
  });
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(state).map(([id, { type, catalog }]) => [
        id,
        [type, catalog],
      ]),
    ),
    {
      deepseek: ["openai", "deepseek"],
      glm: ["openai", "zai"],
      gemini: ["gemini", "google"],
      openrouter: ["openai", "openrouter"],
    },
  );
  assert.equal(state.deepseek.apiKey, "k1");
});

test("migrating twice changes nothing, and a catalog entry the user chose is left alone", () => {
  const once = migrated();
  assert.deepEqual(normalizeProviderState(once), once);
  const chosen: ProviderConfig = {
    id: "deepseek",
    type: "openai",
    catalog: "groq",
    label: "My Groq",
    baseUrl: "https://api.groq.com/openai/v1",
  };
  assert.deepEqual(normalizeProviderState({ deepseek: chosen }).deepseek, {
    ...chosen,
    imageModels: [],
  });
});

test("a catalog provider nobody touched is still untouched; one the user named is not", () => {
  const state = migrated();
  for (const [id, config] of Object.entries(state)) {
    const { apiKey, models, thinkingSwitch, ...rest } = config;
    void [apiKey, models, thinkingSwitch];
    const bare = { ...rest, consent: undefined };
    const named = id === "aihubmix" || id === "aigateway";
    assert.equal(providerUntouched(id, { ...bare, models: [] }), !named, id);
    assert.ok(!providerUntouched(id, { ...bare, apiKey: "k" }), id);
  }
});

test("a catalog provider stores its type, label and address, so 0.3.0 reads it as a compatible one", () => {
  const config = createProviderConfig(
    "openai",
    {},
    {
      catalog: "groq",
      label: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
    },
  );
  assert.deepEqual(
    { type: config.type, label: config.label, baseUrl: config.baseUrl },
    {
      type: "openai",
      label: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
    },
  );
  assert.equal(config.id, "groq");
  assert.equal(
    createProviderConfig("openai", { groq: config }, { catalog: "groq" }).id,
    "groq-2",
  );
});
