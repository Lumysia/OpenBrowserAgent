import assert from "node:assert/strict";
import { test } from "node:test";
import { knownOutputLimit } from "../src/background/model-catalog";
import { piModel, type ProviderModel } from "../src/background/pi-provider";
import { piCatalogModels } from "../src/shared/provider-catalog";
import { PROVIDER_SIGN_INS } from "../src/shared/provider-sign-in";

const PLAN_CATALOG = PROVIDER_SIGN_INS.chatgpt.modelCatalog;

function openaiModel(
  modelName: string,
  extra: Partial<ProviderModel> = {},
): ProviderModel {
  return {
    provider: "openai",
    catalog: "openai",
    apiKey: "",
    baseUrl: "",
    modelName,
    ...extra,
  };
}

test("a ChatGPT plan sign-in takes each model's context window and output limit from the models its plan serves", () => {
  const planModels = piCatalogModels(PLAN_CATALOG);
  const apiModels = piCatalogModels("openai");
  const differing = planModels.filter((plan) => {
    const api = apiModels.find((model) => model.id === plan.id);
    return api && api.contextWindow !== plan.contextWindow;
  });
  assert.ok(planModels.length);
  for (const plan of planModels) {
    const signedIn = piModel(openaiModel(plan.id, { signIn: "chatgpt" }));
    assert.equal(signedIn.contextWindow, plan.contextWindow, plan.id);
    assert.equal(signedIn.maxTokens, plan.maxTokens, plan.id);
    assert.equal(
      knownOutputLimit(openaiModel(plan.id, { signIn: "chatgpt" })),
      plan.maxTokens,
      plan.id,
    );
  }
  for (const plan of differing) {
    const api = apiModels.find((model) => model.id === plan.id)!;
    assert.equal(
      piModel(openaiModel(plan.id)).contextWindow,
      api.contextWindow,
    );
  }
});

test("a plan sign-in keeps the provider's own route and the API catalog for a model its plan list does not have", () => {
  const planIds = new Set(piCatalogModels(PLAN_CATALOG).map(({ id }) => id));
  const apiOnly = piCatalogModels("openai").find(({ id }) => !planIds.has(id));
  assert.ok(apiOnly);
  const signedIn = piModel(openaiModel(apiOnly.id, { signIn: "chatgpt" }));
  assert.equal(signedIn.contextWindow, apiOnly.contextWindow);
  assert.equal(signedIn.api, piModel(openaiModel(apiOnly.id)).api);
  const [plan] = piCatalogModels(PLAN_CATALOG);
  assert.equal(
    piModel(openaiModel(plan.id, { signIn: "chatgpt" })).api,
    piModel(openaiModel(plan.id)).api,
  );
});

test("a context length the model was given beats the catalog, plan or not", () => {
  const [plan] = piCatalogModels(PLAN_CATALOG);
  assert.equal(
    piModel(openaiModel(plan.id, { signIn: "chatgpt", contextLength: 64_000 }))
      .contextWindow,
    64_000,
  );
});
