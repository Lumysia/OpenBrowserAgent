import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONTEXT_POLICY,
  contextLimits,
  tokenChars,
} from "../src/background/context/policy";
import { piModel } from "../src/background/pi-provider";
import {
  DEFAULT_WORKING_BUDGET_TOKENS,
  MIN_WORKING_BUDGET_TOKENS,
  clampWorkingBudget,
} from "../src/shared/config";

test("the working budget is the window up to the setting, and every share follows it", () => {
  const small = contextLimits(128_000);
  assert.equal(small.workingBudget, 128_000);
  assert.equal(small.compactAtTokens, 96_000);
  assert.equal(small.protectRecentTokens, 38_400);
  assert.equal(small.maskBatchTokens, 25_600);
  assert.equal(small.keepRecentTokens, 25_600);
  const huge = contextLimits(1_000_000);
  assert.equal(huge.workingBudget, DEFAULT_WORKING_BUDGET_TOKENS);
  assert.equal(huge.compactAtTokens, 150_000);
  assert.equal(huge.protectRecentTokens, 60_000);
  assert.equal(huge.maskBatchTokens, 40_000);
  assert.equal(contextLimits(1_000_000, 400_000).workingBudget, 400_000);
  assert.equal(contextLimits(100_000, 400_000).workingBudget, 100_000);
});

test("one output may take 4% of the window, between 5k and 25k tokens and an eighth of the working budget", () => {
  assert.equal(contextLimits(32_000).outputCapTokens, 5_000);
  assert.equal(contextLimits(128_000).outputCapTokens, 5_120);
  assert.equal(contextLimits(200_000).outputCapTokens, 8_000);
  assert.equal(contextLimits(1_000_000).outputCapTokens, 25_000);
  assert.equal(contextLimits(1_000_000, 80_000).outputCapTokens, 10_000);
  assert.equal(contextLimits(1_000_000, 32_000).outputCapTokens, 5_000);
  const limits = contextLimits(1_000_000);
  assert.equal(limits.outputCapChars, tokenChars(25_000));
  assert.ok(limits.listedLines > 200);
  assert.ok(limits.foundMatches > 30);
  assert.ok(limits.skillReadChars >= limits.outputCapChars);
});

test("a stored working budget is kept above its floor and defaults when missing", () => {
  assert.equal(clampWorkingBudget(undefined), DEFAULT_WORKING_BUDGET_TOKENS);
  assert.equal(clampWorkingBudget(Number.NaN), DEFAULT_WORKING_BUDGET_TOKENS);
  assert.equal(clampWorkingBudget(1_000), MIN_WORKING_BUDGET_TOKENS);
  assert.equal(clampWorkingBudget(500_000.9), 500_000);
});

test("a model's window comes from the server, then Pi's catalog, then the default", () => {
  const base = {
    provider: "anthropic" as const,
    apiKey: "",
    baseUrl: "",
  };
  assert.equal(
    piModel({ ...base, modelName: "claude-sonnet-5-5", contextLength: 64_000 })
      .contextWindow,
    64_000,
  );
  assert.equal(
    piModel({ ...base, modelName: "claude-sonnet-5-5" }).contextWindow,
    1_000_000,
  );
  assert.equal(
    piModel({ ...base, modelName: "not-in-any-catalog" }).contextWindow,
    CONTEXT_POLICY.defaultContextWindow,
  );
});
