import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { storage } from "../src/shared/storage";
import { approvalOf } from "../src/shared/tasks/approval";
import { approveTask, discardTask } from "../src/shared/tasks/edit";
import { idleReason, plannedRunAt } from "../src/shared/tasks/lifecycle";
import { normalizeTaskStates } from "../src/shared/tasks/normalize";
import type { ScheduledTask, TaskState } from "../src/shared/tasks/types";
import { installChrome } from "./fake-chrome";

const here = { deviceId: "me", allPaused: false };
const NOW = 1_800_000_000_000;

beforeEach(async () => {
  installChrome({ runtime: { onStartup: {} } });
  await storage.taskDeviceId.set("me");
});

const EVENT = {
  kind: "event" as const,
  event: "browserStarted" as const,
  coalesceSeconds: 30,
  maxRunsPerHour: 6,
};

function task(patch: Partial<ScheduledTask> = {}): ScheduledTask {
  return {
    id: "t1",
    title: "Brief",
    prompt: "Summarize my day",
    agentId: "general-agent",
    trigger: EVENT,
    deviceId: "me",
    enabled: true,
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  };
}

async function seed(item: ScheduledTask, state: TaskState) {
  await storage.tasks.replace([item]);
  await storage.taskStates.set({ [item.id]: state });
}

test("an OK an older version stored for a trigger it could not read asks again", () => {
  const states = normalizeTaskStates({
    t1: {
      failures: 0,
      approved: {
        ...approvalOf(task(), NOW),
        trigger: { ...EVENT, kind: "unknown", storedKind: "event" },
      },
    },
  });
  assert.equal(idleReason(task(), states.t1, here), "needsOk");
});

test("allowing a changed trigger drops the old schedule and waiting events", async () => {
  const before = task({
    trigger: { kind: "interval", every: 1, unit: "hours" },
  });
  await seed(task(), {
    failures: 0,
    approved: approvalOf(before, NOW),
    nextRunAt: NOW + 60_000,
    lastRunAt: NOW,
    events: {
      since: NOW,
      count: 1,
      recent: [{ kind: "browserStarted", at: NOW }],
    },
  });
  await approveTask("t1");
  const state = (await storage.taskStates.get()).t1;
  assert.equal(state.nextRunAt, undefined);
  assert.equal(state.events, undefined);
  assert.equal(plannedRunAt(task(), state, here), undefined);
});

test("allowing a synced change of wording keeps the schedule and waiting events", async () => {
  const done = task({ trigger: { kind: "once", at: NOW - 60_000 } });
  await seed(
    { ...done, id: "t1", prompt: "Summarize my whole day" },
    { failures: 0, approved: approvalOf(done, NOW), lastRunAt: NOW },
  );
  await approveTask("t1");
  let state = (await storage.taskStates.get()).t1;
  assert.equal(state.lastRunAt, NOW);
  const [reworded] = await storage.tasks.get();
  assert.equal(plannedRunAt(reworded, state, here), undefined);

  const events = {
    since: NOW,
    count: 1,
    recent: [{ kind: "browserStarted" as const, at: NOW }],
  };
  await seed(task({ prompt: "Summarize my week" }), {
    failures: 0,
    approved: approvalOf(task(), NOW),
    events,
  });
  await approveTask("t1");
  state = (await storage.taskStates.get()).t1;
  assert.deepEqual(state.events, events);
});

test("discarding a synced change restores the allowed look-only setting too", async () => {
  const allowed = task({ readOnly: true });
  await seed(task({ prompt: "Do more", readOnly: undefined }), {
    failures: 0,
    approved: approvalOf(allowed, NOW),
  });
  await discardTask("t1");
  const [restored] = await storage.tasks.get();
  assert.equal(restored.prompt, "Summarize my day");
  assert.equal(restored.readOnly, true);
});
