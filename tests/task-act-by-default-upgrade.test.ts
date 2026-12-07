import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { normalizeAgents } from "../src/shared/agents";
import { storage } from "../src/shared/storage";
import { runStorageMigrations } from "../src/shared/storage-migrations";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { approvalOf } from "../src/shared/tasks/approval";
import { idleReason } from "../src/shared/tasks/lifecycle";
import { normalizeTasks } from "../src/shared/tasks/normalize";
import { runContextFrom } from "../src/shared/tasks/run-context";
import agents030 from "./fixtures/agents-0.3.0.json" with { type: "json" };
import { installChrome } from "./fake-chrome";

const APPROVALS_KEY = "agent-act-approvals";

const lastRelease = {
  agents: [
    ...agents030,
    {
      id: "doer",
      name: "Doer",
      prompt: "",
      toolGroups: ["pages", "browser"],
      workspace: true,
      actUnattended: true,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  approvals: { doer: { toolGroups: ["browser", "pages"] } },
};

beforeEach(async () => {
  installChrome();
  await storage.taskDeviceId.set("me");
  await chrome.storage.local.set({
    [STORAGE_KEYS.agents]: lastRelease.agents,
    [APPROVALS_KEY]: lastRelease.approvals,
  });
});

test("the upgrade drops what this device allowed for acting and leaves the agents as stored", async () => {
  await runStorageMigrations(false);
  const kept = await chrome.storage.local.get(null);
  assert.equal(APPROVALS_KEY in kept, false);
  assert.deepEqual(kept[STORAGE_KEYS.agents], lastRelease.agents);
  assert.deepEqual(
    normalizeAgents(await storage.agents.get()).map((agent) => agent.id),
    ["general-agent", "buyer", "doer"],
  );
});

test("a task whose agent waited for acting to be allowed here runs without it, and still waits for its own OK", () => {
  const [task] = normalizeTasks([
    {
      id: "t",
      title: "Reorder",
      prompt: "Reorder it",
      agentId: "doer",
      trigger: { kind: "daily", time: "09:00" },
      deviceId: "me",
      enabled: true,
      createdAt: 1,
      updatedAt: 1,
    },
  ]);
  const context = runContextFrom({
    deviceId: "me",
    preferences: { tasksPaused: false },
  });
  assert.equal(idleReason(task, { failures: 0 }, context), "needsOk");
  assert.equal(
    idleReason(task, { failures: 0, approved: approvalOf(task, 0) }, context),
    undefined,
  );
});
