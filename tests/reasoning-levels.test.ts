import assert from "node:assert/strict";
import { test } from "node:test";
import type { ThinkingLevel } from "@earendil-works/pi-ai";
import { THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import { piModel } from "../src/background/pi-provider";
import { handleProviderRequestMessage } from "../src/background/provider-requests";
import {
  chatReasoning,
  effectiveReasoning,
  levelsModel,
  supportedLevels,
  type LeveledModel,
} from "../src/background/thinking-levels";
import { mergePreferences } from "../src/shared/default-preferences";
import { requestModelReasoning } from "../src/shared/provider-requests";
import {
  QUICK_TASK_REASONING,
  REASONING_DEFAULT,
  readThinkingLevels,
} from "../src/shared/reasoning";
import { storage } from "../src/shared/storage";
import { installChrome } from "./fake-chrome";

function levels(config: LeveledModel) {
  return levelsModel(
    config,
    piModel({ ...config, apiKey: "", baseUrl: "http://localhost" }),
  );
}

const sonnet: LeveledModel = {
  provider: "anthropic",
  modelName: "claude-sonnet-5-5",
};
const unknown: LeveledModel = { provider: "anthropic", modelName: "fixture" };

test("levels read from storage are known, in Pi's order and listed once", () => {
  assert.deepEqual(
    readThinkingLevels(["high", "bogus", "low", "high", 3, null, "off"]),
    ["low", "high"],
  );
  assert.deepEqual(readThinkingLevels(undefined), []);
  assert.deepEqual(readThinkingLevels("high"), []);
  assert.deepEqual(readThinkingLevels([...THINKING_LEVELS].reverse()), [
    ...THINKING_LEVELS,
  ]);
});

test("a model's levels come from what was declared for it, else Pi's catalog, else nothing", () => {
  assert.deepEqual(supportedLevels(levels(sonnet)), [
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
  ]);
  assert.deepEqual(
    supportedLevels(levels({ ...sonnet, thinkingLevels: ["high", "low"] })),
    ["low", "high"],
  );
  assert.deepEqual(
    supportedLevels(levels({ ...unknown, thinkingLevels: ["medium"] })),
    ["medium"],
  );
  assert.deepEqual(supportedLevels(levels(unknown)), []);
  assert.deepEqual(
    supportedLevels(levels({ provider: "openai", modelName: "gpt-4o" })),
    [],
  );
});

test("the side panel gets a catalog model's levels on a custom OpenAI-compatible provider", async () => {
  const extension = { id: "oba", url: "chrome-extension://oba/sidepanel.html" };
  installChrome({
    runtime: {
      id: extension.id,
      getURL: (path: string) => `chrome-extension://oba/${path}`,
      sendMessage: (message: unknown) =>
        new Promise((reply) =>
          handleProviderRequestMessage(message, extension, reply),
        ),
    },
  });
  await storage.provider.replace({
    proxy: {
      type: "openai",
      label: "Proxy",
      baseUrl: "https://proxy.example/v1",
      models: [
        {
          id: "proxy:gpt-6.3-astra",
          name: "gpt-6.3-astra",
          displayName: "Proxy · GPT-6.3 Astra",
        },
      ],
    },
  });
  assert.deepEqual(
    await requestModelReasoning("minimal", "proxy:gpt-6.3-astra"),
    { levels: ["low", "medium", "high", "xhigh", "max"], effort: "low" },
  );
});

test("a stored effort the model supports is kept, anything else without a level stays default", () => {
  const model = levels(sonnet);
  for (const level of supportedLevels(model))
    assert.equal(effectiveReasoning(model, level), level);
  for (const stored of [REASONING_DEFAULT, undefined, "bogus", "off", 3])
    assert.equal(effectiveReasoning(model, stored), REASONING_DEFAULT);
});

test("a stored effort the model lacks becomes the level Pi clamps it to", () => {
  const model = levels(sonnet);
  assert.equal(effectiveReasoning(model, "minimal"), "low");
  const declared = (...declared: ThinkingLevel[]) =>
    levels({ ...unknown, thinkingLevels: declared });
  assert.equal(effectiveReasoning(declared("high", "max"), "low"), "high");
  assert.equal(effectiveReasoning(declared("low", "high"), "medium"), "high");
  assert.equal(effectiveReasoning(declared("low", "medium"), "max"), "medium");
});

test("a model without levels offers only the default", () => {
  for (const stored of ["default", "low", "medium", "high"] as const)
    assert.equal(
      effectiveReasoning(levels(unknown), stored),
      REASONING_DEFAULT,
    );
});

test("preferences written by 0.3.0 keep their effort and read as a level of any model", () => {
  const model = levels({ ...unknown, thinkingLevels: ["low", "medium"] });
  for (const stored of ["default", "low", "medium", "high"] as const) {
    const preferences = mergePreferences({ reasoningEffort: stored });
    assert.equal(preferences.reasoningEffort, stored);
    assert.equal(
      effectiveReasoning(model, preferences.reasoningEffort),
      stored === "high" ? "medium" : stored,
    );
  }
});

test("a quick request keeps its own marker, a chat request gets the effective level", () => {
  const config: LeveledModel = {
    provider: "openai",
    catalog: "deepseek",
    modelName: "deepseek-v4-pro",
  };
  const model = piModel({ ...config, apiKey: "", baseUrl: "" });
  assert.equal(
    chatReasoning(config, model, QUICK_TASK_REASONING),
    QUICK_TASK_REASONING,
  );
  assert.equal(chatReasoning(config, model, "low"), "high");
  assert.equal(chatReasoning(config, model, undefined), REASONING_DEFAULT);
  assert.equal(
    chatReasoning({ ...config, thinkingLevels: ["low"] }, model, "high"),
    "low",
  );
});
