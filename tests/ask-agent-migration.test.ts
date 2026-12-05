import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  ASK_AGENT_ID,
  BUILTIN_AGENTS,
  DEFAULT_AGENT_ID,
  RETIRED_ASK_AGENT,
  findAgent,
  hasToolGroup,
  mayActUnattended,
  normalizeAgents,
  resolveAgent,
} from "../src/shared/agents";
import { storage } from "../src/shared/storage";
import { askAgentBecomesCustom } from "../src/shared/storage-migrations";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { createTask } from "../src/shared/tasks/edit";
import type { Agent } from "../src/shared/types";
import agents030 from "./fixtures/agents-0.3.0.json" with { type: "json" };
import { installChrome } from "./fake-chrome";

const READ_ONLY = ["pages", "web", "images", "skills"];

beforeEach(async () => {
  installChrome();
  await storage.taskDeviceId.set("me");
  await chrome.storage.local.set({
    [STORAGE_KEYS.agents]: agents030,
    [STORAGE_KEYS.language]: "en-US",
  });
});

const ids = async () => (await storage.agents.get()).map((agent) => agent.id);

test("Ask is no longer built in, and 0.3.0's stored built-in entry is not read as an agent", async () => {
  assert.deepEqual(
    BUILTIN_AGENTS.map((agent) => agent.id),
    [DEFAULT_AGENT_ID],
  );
  assert.deepEqual(await ids(), [DEFAULT_AGENT_ID, "buyer"]);
  assert.deepEqual(
    normalizeAgents(undefined).map((agent) => agent.id),
    [DEFAULT_AGENT_ID],
  );
});

test("a user who never used Ask just loses it", async () => {
  await askAgentBecomesCustom();
  assert.deepEqual(await ids(), [DEFAULT_AGENT_ID, "buyer"]);
});

test("a chosen Ask agent stays, read-only, as an agent of their own", async () => {
  await storage.preferences.update((current) => ({
    ...current,
    selectedAgentId: ASK_AGENT_ID,
  }));
  await askAgentBecomesCustom();
  const ask = (await storage.agents.get()).find(
    (agent) => agent.id === ASK_AGENT_ID,
  )!;
  assert.ok(ask);
  assert.equal(ask.builtin, undefined);
  assert.deepEqual(ask.toolGroups, READ_ONLY);
  assert.equal(ask.askGroups, undefined);
  assert.equal(mayActUnattended(ask), false);
  assert.equal(ask.name, "Ask");
  await askAgentBecomesCustom();
  assert.equal((await ids()).filter((id) => id === ASK_AGENT_ID).length, 1);
  const resolved = resolveAgent(
    await storage.agents.get(),
    (await storage.preferences.get()).selectedAgentId,
  );
  assert.equal(resolved.id, ASK_AGENT_ID);
  for (const group of ["browser", "localExecution", "mcp", "tasks"] as const)
    assert.equal(hasToolGroup(resolved, group), false, group);
});

test("a task bound to Ask keeps an agent that cannot act", async () => {
  const task = (await createTask({
    title: "Summarise",
    prompt: "Summarise the page",
    agentId: ASK_AGENT_ID,
    trigger: { kind: "watch", url: "https://shop.test/", everyMinutes: 5 },
  }))!;
  await askAgentBecomesCustom();
  const agent = resolveAgent(await storage.agents.get(), task.agentId);
  assert.equal(agent.id, ASK_AGENT_ID);
  assert.deepEqual(agent.toolGroups, READ_ONLY);
  assert.equal(mayActUnattended(agent), false);
});

test("a binding that arrives after the migration, or never migrated, still gets the read-only Ask, never Browse", async () => {
  const stored = await storage.agents.get();
  const found = findAgent(stored, ASK_AGENT_ID)!;
  assert.deepEqual(found.toolGroups, RETIRED_ASK_AGENT.toolGroups);
  const resolved = resolveAgent(stored, ASK_AGENT_ID);
  assert.notEqual(resolved.id, DEFAULT_AGENT_ID);
  assert.equal(hasToolGroup(resolved, "browser"), false);
  assert.equal(findAgent(stored, "unknown"), undefined);
  assert.equal(resolveAgent(stored, "unknown").id, DEFAULT_AGENT_ID);
});

test("agents of the user's own come through untouched", async () => {
  const buyer = (await storage.agents.get()).find(
    (agent) => agent.id === "buyer",
  ) as Agent;
  assert.deepEqual(buyer.toolGroups, ["pages", "browser", "web"]);
  assert.equal(buyer.askGroups, undefined);
  assert.equal(buyer.workspace, true);
});
