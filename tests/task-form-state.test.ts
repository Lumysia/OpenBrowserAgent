import assert from "node:assert/strict";
import { test } from "node:test";
import {
  draftFromForm,
  formFor,
} from "../entrypoints/sidepanel/tasks/task-form-state";
import type { ScheduledTask } from "../src/shared/tasks/types";

const defaults = { agentId: "general-agent", deviceId: "dev", now: 0 };

const task: ScheduledTask = {
  id: "t1",
  title: "Look",
  prompt: "Check the page",
  agentId: "buyer",
  trigger: { kind: "daily", time: "09:00" },
  deviceId: "dev",
  enabled: true,
  readOnly: true,
  createdAt: 1,
  updatedAt: 1,
};

test("the form keeps a task's only-look choice and saves what the user sets", () => {
  const form = formFor(task, undefined, defaults);
  assert.equal(form.readOnly, true);
  const kept = draftFromForm(form);
  assert.ok("draft" in kept && kept.draft.readOnly === true);
  const widened = draftFromForm({ ...form, readOnly: false });
  assert.ok("draft" in widened && widened.draft.readOnly === false);
  assert.equal(formFor(undefined, undefined, defaults).readOnly, false);
});

test("a task title made from a long instruction is cut between words", () => {
  const form = {
    ...formFor(undefined, undefined, defaults),
    prompt:
      "Check the price of the blue running shoes on this page every morning and tell me if it drops",
  };
  const result = draftFromForm(form);
  assert.ok("draft" in result);
  assert.equal(
    result.draft.title,
    "Check the price of the blue running shoes on this page every",
  );
});
