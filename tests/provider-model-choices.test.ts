import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogProvider } from "../src/shared/provider-catalog";
import {
  catalogModelChoices,
  mergeModelChoices,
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
  assert.ok((gpt?.contextLength || 0) > 100000);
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

test("the server's list wins over the catalog's for a model both name", () => {
  const listed = [
    { id: "p:a", name: "a", displayName: "P · A from the server" },
    { id: "p:z", name: "z", displayName: "P · Z" },
  ];
  const catalog = [
    { id: "p:a", name: "a", displayName: "P · A from the catalog" },
    { id: "p:b", name: "b", displayName: "P · B" },
  ];
  assert.deepEqual(
    mergeModelChoices(catalog, listed).map((model) => model.displayName),
    ["P · A from the server", "P · Z", "P · B"],
  );
  assert.deepEqual(mergeModelChoices(catalog, []), catalog);
});
