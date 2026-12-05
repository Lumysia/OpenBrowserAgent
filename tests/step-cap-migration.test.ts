import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEFAULT_MAX_TOOL_STEPS } from "../src/shared/config";
import { storage } from "../src/shared/storage";
import {
  raiseDefaultStepCap,
  runStorageMigrations,
} from "../src/shared/storage-migrations";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import preferences0430 from "./fixtures/preferences-0.4.0-alpha.3.json" with { type: "json" };
import { installChrome } from "./fake-chrome";

beforeEach(() => installChrome());

async function capAfter(stored: object | undefined) {
  if (stored)
    await chrome.storage.local.set({ [STORAGE_KEYS.preferences]: stored });
  await raiseDefaultStepCap();
  return (await storage.preferences.get()).maxToolSteps;
}

test("a step limit still at the old default of 50 moves to the new default and nothing else changes", async () => {
  assert.equal(DEFAULT_MAX_TOOL_STEPS, 100);
  assert.equal(preferences0430.maxToolSteps, 50);
  assert.equal(await capAfter(preferences0430), 100);
  assert.deepEqual(await storage.preferences.get(), {
    ...preferences0430,
    maxToolSteps: 100,
  });
});

test("a step limit the user chose is kept, including 0", async () => {
  assert.equal(await capAfter({ maxToolSteps: 30 }), 30);
  assert.equal(await capAfter({ maxToolSteps: 0 }), 0);
});

test("no stored limit means the new default", async () => {
  assert.equal(await capAfter(undefined), 100);
});

test("the migration runs once: a 50 the user sets afterwards is kept", async () => {
  await chrome.storage.local.set({
    [STORAGE_KEYS.preferences]: preferences0430,
  });
  await runStorageMigrations(false);
  assert.equal((await storage.preferences.get()).maxToolSteps, 100);
  await storage.preferences.update((current) => ({
    ...current,
    maxToolSteps: 50,
  }));
  await runStorageMigrations(false);
  assert.equal((await storage.preferences.get()).maxToolSteps, 50);
});
