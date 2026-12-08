import assert from "node:assert/strict";
import { test } from "node:test";
import { storage } from "../src/shared/storage";
import { runTask } from "../src/background/tasks/scheduler";
import { schedulerEnv, task as schedulerTask } from "./task-scheduler-env";
import {
  afterRun,
  endOutage,
  outageKnown,
} from "../src/shared/tasks/lifecycle";
import { normalizeTaskStates } from "../src/shared/tasks/normalize";
import { REPLY_FAILURE, type ReplyFailure } from "../src/shared/reply-failure";
import {
  TASK_LIMITS,
  TASK_RESULT,
  type ScheduledTask,
  type TaskState,
} from "../src/shared/tasks/types";

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;

const TASK: ScheduledTask = {
  id: "t1",
  title: "News",
  prompt: "Tell me what is new",
  agentId: "general-agent",
  trigger: { kind: "interval", every: 1, unit: "hours" },
  deviceId: "me",
  enabled: true,
  createdAt: NOW,
  updatedAt: NOW,
};

const QUOTA: ReplyFailure = {
  kind: REPLY_FAILURE.quota,
  providerId: "p1",
  quota: { scope: "credit" },
};

function outageRun(at: number, chatId: string, failure = QUOTA) {
  return {
    failed: false,
    skipped: true,
    outage: failure,
    result: { status: TASK_RESULT.unchanged, at, chatId },
  };
}

test("an outage never counts toward pausing and is told once", () => {
  let state: TaskState = { failures: 1 };
  const notices: Array<string | null> = [];
  for (let run = 0; run < TASK_LIMITS.failuresToPause + 2; run++) {
    const next = afterRun(TASK, state, outageRun(NOW, `c${run}`), NOW + run);
    notices.push(next.notice);
    state = next.state;
  }
  assert.equal(state.failures, 1);
  assert.equal(state.pausedBy, undefined);
  assert.deepEqual(notices.filter(Boolean), ["modelOutage"]);
  assert.equal(state.modelOutage?.at, NOW);
  assert.equal(
    state.modelOutage?.chatId,
    `c${TASK_LIMITS.failuresToPause + 1}`,
  );
  assert.equal(state.nextRunAt, NOW + TASK_LIMITS.failuresToPause + 1 + HOUR);
});

test("a run that gets through ends the outage", () => {
  const blocked = afterRun(TASK, { failures: 0 }, outageRun(NOW, "c"), NOW);
  const { state } = afterRun(
    TASK,
    blocked.state,
    {
      failed: false,
      answer: "Two posts.",
      result: { status: TASK_RESULT.reported, at: NOW + HOUR },
    },
    NOW + HOUR,
  );
  assert.equal(state.modelOutage, undefined);
});

test("a second task of the same provider adds no notification", () => {
  const states = {
    t1: afterRun(TASK, { failures: 0 }, outageRun(NOW, "c"), NOW).state,
  };
  assert.equal(outageKnown(states, "t2", QUOTA), true);
  assert.equal(outageKnown(states, "t1", QUOTA), false);
  assert.equal(
    outageKnown(states, "t2", {
      kind: REPLY_FAILURE.offline,
      providerId: "p2",
    }),
    false,
  );
});

test("state from the last release has no outage and loads as before", () => {
  const states = normalizeTaskStates({
    t1: { failures: 2, lastRunAt: NOW },
    t2: {
      failures: 0,
      modelOutage: { failure: { kind: "nonsense" }, at: NOW },
    },
    t3: { failures: 0, modelOutage: { failure: QUOTA, at: NOW, chatId: "c" } },
  });
  assert.equal(states.t1.modelOutage, undefined);
  assert.equal(states.t1.failures, 2);
  assert.equal(states.t2.modelOutage, undefined);
  assert.deepEqual(states.t3.modelOutage, {
    failure: QUOTA,
    at: NOW,
    chatId: "c",
  });
});

test("two tasks hit by one outage notify once and keep one error chat each", async () => {
  let count = 0;
  const env = await schedulerEnv({
    tasks: [schedulerTask({ id: "t1" }), schedulerTask({ id: "t2" })],
    run: async (task) => outageRun(Date.now(), `${task.id}-${++count}`),
  });
  await storage.chats.replace(
    ["t1-1", "t2-2", "t1-3"].map((id) => ({
      id,
      title: id,
      messageCount: 0,
      createdAt: NOW,
      updatedAt: NOW,
    })),
  );
  await runTask("t1", { manual: true });
  await runTask("t2", { manual: true });
  await runTask("t1", { manual: true });
  const states = await storage.taskStates.get();
  assert.equal(env.notifications.length, 1);
  assert.equal(states.t1.modelOutage?.chatId, "t1-3");
  assert.equal(states.t2.modelOutage?.chatId, "t2-2");
  assert.equal(states.t1.failures, 0);
  assert.deepEqual(
    (await storage.chats.get()).map((chat) => chat.id),
    ["t2-2", "t1-3"],
  );
});

test("an answer from the provider ends its outage for every task, so the next one is told", () => {
  const blocked = afterRun(
    TASK,
    { failures: 0 },
    outageRun(NOW, "c"),
    NOW,
  ).state;
  const other = { kind: REPLY_FAILURE.offline, providerId: "p2" } as const;
  const elsewhere = afterRun(
    TASK,
    { failures: 0 },
    outageRun(NOW, "d", other),
    NOW,
  ).state;
  const states = endOutage({ t1: blocked, t2: blocked, t3: elsewhere }, "p1");
  assert.equal(states.t1.modelOutage, undefined);
  assert.equal(states.t2.modelOutage, undefined);
  assert.ok(states.t3.modelOutage);
  assert.equal(outageKnown(states, "t1", QUOTA), false);
});
