import assert from "node:assert/strict";
import { test } from "node:test";
import {
  catalogProvider,
  piCatalogModels,
} from "../src/shared/provider-catalog";
import {
  catalogModelChoices,
  modelChoices,
} from "../src/shared/provider-model-choices";

test("a catalog provider offers the models its catalog lists for the default endpoint, named for the provider", () => {
  const choices = catalogModelChoices("openai-1", {
    type: "openai",
    catalog: "openai",
  });
  const entry = catalogProvider("openai")!;
  assert.ok(choices.length > 5);
  assert.ok(choices.length <= entry.models.length);
  const gpt = choices.find((model) => model.name === "gpt-4.1");
  assert.equal(gpt?.id, "openai-1:gpt-4.1");
  assert.match(gpt?.displayName || "", /GPT-4\.1$/);
  assert.equal(gpt?.contextLength, undefined);
  assert.ok(
    choices.every((model) => model.id === `openai-1:${model.name}`),
    "ids follow the provider",
  );
});

test("a provider with no catalog entry offers nothing from the catalog", () => {
  assert.deepEqual(
    catalogModelChoices("custom-1", { type: "openai", baseUrl: "https://x.y" }),
    [],
  );
  assert.deepEqual(
    catalogModelChoices("custom-1", { type: "openai", catalog: "nope" }),
    [],
  );
});

test("the server's list replaces the catalog's, which only stands in when the server gave nothing", () => {
  const config = { type: "openai" as const, catalog: "openai" };
  const listed = [
    { id: "p:a", name: "a", displayName: "P · A from the server" },
    { id: "p:z", name: "z", displayName: "P · Z" },
  ];
  assert.deepEqual(modelChoices("p", config, listed), listed);
  assert.deepEqual(
    modelChoices("p", config, []),
    catalogModelChoices("p", config),
  );
  assert.deepEqual(
    modelChoices("p", config, undefined),
    catalogModelChoices("p", config),
  );
});

test("a ChatGPT plan sign-in falls back to the models its plan serves, an API key to the API catalog", () => {
  const plan = catalogModelChoices("chatgpt-1", {
    type: "openai",
    catalog: "openai",
    signIn: "chatgpt",
  }).map((model) => model.name);
  const codex = piCatalogModels("openai-codex").map((model) => model.id);
  assert.equal(codex.length, 10);
  assert.deepEqual(plan, codex);
  const key = catalogModelChoices("openai-1", {
    type: "openai",
    catalog: "openai",
    apiKey: "sk-1",
  }).map((model) => model.name);
  assert.ok(key.includes("o3"));
  assert.ok(plan.every((name) => !["o3", "o3-pro"].includes(name)));
  assert.ok(key.length > plan.length);
});
