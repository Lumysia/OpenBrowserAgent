import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import {
  resolveHelperModel,
  resolveImageModel,
  resolveModel,
} from "../src/background/model-resolver";
import { DEFAULT_PREFERENCES } from "../src/shared/default-preferences";
import { chooseChatModel } from "../src/shared/model-choice";
import { createProviderConfig } from "../src/shared/provider-instances";
import { storage } from "../src/shared/storage";
import type { ProviderConfig, ProviderState } from "../src/shared/types";
import { USER_ERROR_CODE, UserError } from "../src/shared/user-errors";
import { installPiRuntimeBrowser } from "./pi-runtime-helpers";

installPiRuntimeBrowser();
afterEach(() => mock.restoreAll());

function stored(providers: ProviderState, preferences = {}) {
  mock.restoreAll();
  mock.method(storage.provider, "get", async () => providers);
  mock.method(storage.preferences, "get", async () => ({
    ...DEFAULT_PREFERENCES,
    ...preferences,
  }));
}

const remote = (host: string, extra: object = {}): ProviderConfig => ({
  type: "openai",
  baseUrl: `https://${host}/v1`,
  models: [{ id: `${host}:m`, name: "m" }],
  imageModels: [{ id: `${host}:img`, name: "img" }],
  ...extra,
});

test("a remote provider the user added is used with or without a key, whatever permission an earlier version stored", async () => {
  const consent = (host: string) => ({ consent: { host, grantedAt: 1 } });
  for (const extra of [
    {},
    { apiKey: "sk" },
    consent("gateway.example"),
    consent("old.example"),
  ]) {
    stored(
      {
        p: remote("gateway.example", extra),
        h: remote("helper.example", extra),
      },
      { selectedImageModelId: "gateway.example:img" },
    );
    const chat = await resolveModel("gateway.example:m");
    assert.equal(chat.baseUrl, "https://gateway.example/v1");
    assert.equal((await resolveImageModel()).modelName, "img");
    const helper = await resolveHelperModel("helper.example:m", chat);
    assert.equal(helper.baseUrl, "https://helper.example/v1");
  }
});

test("only a provider the user added, with a model they chose, is a fallback", async () => {
  assert.deepEqual(await storage.provider.get(), {});
  const listed = createProviderConfig(
    "openai",
    {},
    { catalog: "groq", label: "Groq", baseUrl: "https://api.groq.com/v1" },
  );
  const states: ProviderState[] = [{}, { groq: listed }];
  for (const providers of states) {
    stored(providers);
    await assert.rejects(
      resolveModel(),
      (error) =>
        error instanceof UserError && error.code === USER_ERROR_CODE.noModel,
    );
  }
});

test("the chat model choice keeps the resolver's order", () => {
  const providers = {
    a: { type: "openai" as const, models: [{ id: "a1", name: "a1" }] },
    b: { type: "openai" as const, models: [{ id: "b1", name: "b1" }] },
  };
  const prefs = { ...DEFAULT_PREFERENCES, selectedModelId: "b1" };
  assert.equal(chooseChatModel(providers, prefs, "a1")?.providerId, "a");
  assert.equal(chooseChatModel(providers, prefs, "gone")?.providerId, "b");
  assert.equal(
    chooseChatModel(providers, { ...DEFAULT_PREFERENCES })?.providerId,
    "a",
  );
  assert.equal(chooseChatModel({}, prefs), undefined);
});
