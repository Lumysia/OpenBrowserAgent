import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { modelRoute } from "../src/background/model-catalog";
import { piModel, requestText } from "../src/background/pi-provider";
import {
  catalogApiBaseUrl,
  catalogBaseUrl,
  catalogProvider,
  catalogProviders,
  kindCatalog,
  withCatalogBaseUrl,
} from "../src/shared/provider-catalog";
import {
  catalogSignIn,
  PROVIDER_SIGN_INS,
} from "../src/shared/provider-sign-in";
import { isProviderApi, providerKindOfApi } from "../src/shared/providers";
import { installChrome } from "./fake-chrome";
import { providerFixture, reply } from "./provider-fixtures";

const piProviders = () => builtinProviders();

test("Pi's providers that OBA can stream and that need no account or template are the presets", () => {
  const listed = new Set(catalogProviders().map((entry) => entry.id));
  const unlisted = piProviders().filter((provider) => !listed.has(provider.id));
  assert.ok(listed.size >= 30, String(listed.size));
  for (const provider of unlisted) {
    const models = provider.getModels();
    const urls = [provider.baseUrl, ...models.map((model) => model.baseUrl)];
    const reasons = [
      !models.length && "no models",
      urls.some((url) => url?.includes("{")) && "address with a placeholder",
      models.every((model) => !model.baseUrl) && "no address",
      provider.id === "github-copilot" && "the vendor's own client only",
      !models.some((model) => isProviderApi(model.api)) &&
        "an API OBA does not stream",
    ].filter(Boolean);
    assert.ok(reasons.length, `${provider.id} is left out without a reason`);
  }
  assert.deepEqual(unlisted.map((provider) => provider.id).sort(), [
    "amazon-bedrock",
    "azure",
    "cloudflare-ai-gateway",
    "cloudflare-workers-ai",
    "github-copilot",
    "google-vertex",
    "openai-codex",
    "radius",
    "typesafe",
  ]);
});

test("each preset has a name, a host, models and an address OBA can send to", () => {
  const entries = catalogProviders();
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
  for (const entry of entries) {
    assert.ok(entry.name, entry.id);
    assert.ok(entry.models.length, entry.id);
    assert.ok(providerKindOfApi(entry.api), entry.id);
    assert.equal(entry.type, providerKindOfApi(entry.api), entry.id);
    assert.doesNotMatch(entry.apiBaseUrl, /[{}]/, entry.id);
    assert.equal(entry.host, new URL(entry.apiBaseUrl).host, entry.id);
    assert.equal(
      entry.baseUrl,
      catalogBaseUrl(entry.type, entry.apiBaseUrl),
      entry.id,
    );
  }
  assert.deepEqual(
    entries.map((entry) => entry.name),
    [...entries.map((entry) => entry.name)].sort((a, b) => a.localeCompare(b)),
  );
});

test("the presets people look for are there, with the API Pi names for each", () => {
  const api = (id: string) => catalogProvider(id)?.api;
  assert.equal(api("openai"), "openai-responses");
  assert.equal(api("anthropic"), "anthropic-messages");
  assert.equal(api("google"), "google-generative-ai");
  assert.equal(api("mistral"), "mistral-conversations");
  assert.equal(api("openrouter"), "openai-completions");
  for (const id of ["deepseek", "groq", "xai", "together", "moonshotai"])
    assert.ok(catalogProvider(id), id);
  assert.equal(catalogProvider("github-copilot"), undefined);
});

test("Pi's address and OBA's differ only by the path the kind keeps in its base URL", () => {
  assert.equal(
    catalogBaseUrl("anthropic", "https://api.anthropic.com"),
    "https://api.anthropic.com/v1",
  );
  assert.equal(
    catalogApiBaseUrl("anthropic", "https://api.anthropic.com/v1/"),
    "https://api.anthropic.com",
  );
  assert.equal(
    catalogApiBaseUrl("anthropic", "https://proxy.example/claude"),
    "https://proxy.example/claude",
  );
  assert.equal(
    catalogBaseUrl(
      "gemini",
      "https://generativelanguage.googleapis.com/v1beta",
    ),
    undefined,
  );
  assert.equal(
    withCatalogBaseUrl({ catalog: "groq", baseUrl: " " }).baseUrl,
    catalogProvider("groq")?.baseUrl,
  );
  assert.equal(
    withCatalogBaseUrl({ catalog: "groq", baseUrl: "https://mine.example/v1" })
      .baseUrl,
    "https://mine.example/v1",
  );
  assert.equal(kindCatalog("openai"), "openai");
  assert.equal(kindCatalog("anthropic"), "anthropic");
  assert.equal(kindCatalog("ollama"), undefined);
});

test("a plan that signs in belongs to the preset of its vendor", () => {
  assert.equal(catalogSignIn("openai"), "chatgpt");
  assert.equal(catalogSignIn("openrouter"), "openrouter");
  assert.equal(catalogSignIn("anthropic"), undefined);
  assert.equal(catalogSignIn("github-copilot"), undefined);
  assert.equal(catalogSignIn(undefined), undefined);
  for (const definition of Object.values(PROVIDER_SIGN_INS))
    assert.ok(catalogProvider(definition.catalog), definition.catalog);
});

const request = (catalog: string, baseUrl: string, modelName: string) => ({
  provider: catalogProvider(catalog)!.type,
  catalog,
  baseUrl,
  modelName,
});

test("at its own address a preset sends each model the way Pi lists it", () => {
  const openrouter = catalogProvider("openrouter")!;
  const claude = openrouter.models.find(
    (model) => model.api === "anthropic-messages",
  )!;
  const chat = openrouter.models.find(
    (model) => model.api === "openai-completions",
  )!;
  const own = openrouter.baseUrl!;
  assert.deepEqual(pick(modelRoute(request("openrouter", own, claude.id))), [
    "anthropic-messages",
    "https://openrouter.ai/api",
  ]);
  assert.deepEqual(pick(modelRoute(request("openrouter", own, chat.id))), [
    "openai-completions",
    "https://openrouter.ai/api/v1",
  ]);
  assert.deepEqual(
    pick(modelRoute(request("openrouter", "", "someone/new-model"))),
    ["openai-completions", "https://openrouter.ai/api/v1"],
  );
  const direct = piModel({
    ...request("anthropic", "", "claude-sonnet-4-5"),
    apiKey: "",
  });
  assert.deepEqual(
    [direct.api, direct.baseUrl, direct.provider],
    ["anthropic-messages", "https://api.anthropic.com", "anthropic"],
  );
});

test("at another address a preset speaks its kind's API there, whatever Pi lists", () => {
  const claude = catalogProvider("openrouter")!.models.find(
    (model) => model.api === "anthropic-messages",
  )!;
  const proxy = "https://gateway.example/v1";
  assert.deepEqual(pick(modelRoute(request("openrouter", proxy, claude.id))), [
    "openai-completions",
    proxy,
  ]);
  assert.deepEqual(
    pick(
      modelRoute(
        request("anthropic", "https://gateway.example/v1", "claude-x"),
      ),
    ),
    ["anthropic-messages", "https://gateway.example"],
  );
  assert.deepEqual(
    pick(modelRoute({ provider: "openai", baseUrl: proxy, modelName: "m" })),
    ["openai-completions", proxy],
  );
  assert.deepEqual(
    pick(
      modelRoute({
        provider: "ollama",
        baseUrl: "http://localhost:11434",
        modelName: "m",
      }),
    ),
    ["openai-completions", "http://localhost:11434/v1"],
  );
});

function pick({ api, baseUrl }: { api: string; baseUrl: string }) {
  return [api, baseUrl];
}

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

test("a request to a preset's own host reaches the endpoint Pi lists for that model", async () => {
  installChrome();
  const fixture = await providerFixture((received, response) =>
    reply(response, received.protocol, { text: "OK" }),
  );
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.host !== "openrouter.ai") return realFetch(input, init);
    const local = `${fixture.baseUrl}${url.pathname}${url.search}`;
    return realFetch(
      input instanceof Request ? new Request(local, input) : local,
      init,
    );
  };
  restore = () => {
    globalThis.fetch = realFetch;
  };
  try {
    const openrouter = catalogProvider("openrouter")!;
    const claude = openrouter.models.find(
      (model) => model.api === "anthropic-messages",
    )!;
    const chat = openrouter.models.find(
      (model) => model.api === "openai-completions",
    )!;
    for (const modelName of [claude.id, chat.id])
      await requestText(
        {
          ...request("openrouter", openrouter.baseUrl!, modelName),
          apiKey: "key",
        },
        { prompt: "Hi" },
      );
    assert.deepEqual(
      fixture.requests.map((received) => [
        received.protocol,
        new URL(received.url, "http://localhost").pathname,
      ]),
      [
        ["anthropic", "/api/v1/messages"],
        ["openai", "/api/v1/chat/completions"],
      ],
    );
  } finally {
    await fixture.close();
  }
});
