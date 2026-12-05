import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEFAULT_MAX_TOOL_STEPS } from "../src/shared/config";
import { storage } from "../src/shared/storage";
import { raiseDefaultStepCap } from "../src/shared/storage-migrations";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { installChrome } from "./fake-chrome";

beforeEach(() => installChrome());

async function capAfter(stored: object | undefined) {
  if (stored)
    await chrome.storage.local.set({ [STORAGE_KEYS.preferences]: stored });
  await raiseDefaultStepCap();
  return (await storage.preferences.get()).maxToolSteps;
}

test("a step limit still at the old default of 50 moves to the new default", async () => {
  assert.equal(DEFAULT_MAX_TOOL_STEPS, 100);
  assert.equal(await capAfter({ maxToolSteps: 50, autoScroll: false }), 100);
  assert.equal((await storage.preferences.get()).autoScroll, false);
});

test("a step limit the user chose is kept, including 0", async () => {
  assert.equal(await capAfter({ maxToolSteps: 30 }), 30);
  assert.equal(await capAfter({ maxToolSteps: 0 }), 0);
});

test("no stored limit means the new default", async () => {
  assert.equal(await capAfter(undefined), 100);
});
