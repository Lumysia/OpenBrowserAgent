import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { armTasks, runTask } from "../src/background/tasks/scheduler";
import {
  countPageCommits,
  type PageGuard,
} from "../src/background/tasks/page-guard";
import { endCall, startCall } from "../src/background/tools/page-follow";
import type { ToolDefinition } from "../src/background/tools/types";
import { storage } from "../src/shared/storage";
import { approvalOf } from "../src/shared/tasks/approval";
import { approveTask, updateTask } from "../src/shared/tasks/edit";
import { withEvent, type EventTrigger } from "../src/shared/tasks/events";
import {
  afterRun,
  idleReason,
  runnableAt,
} from "../src/shared/tasks/lifecycle";
import { REPLY_FAILURE } from "../src/shared/reply-failure";
import { TASK_RESULT, type TaskState } from "../src/shared/tasks/types";
import { reported, schedulerEnv, settle, task } from "./task-scheduler-env";

afterEach(() => mock.restoreAll());

const HOUR = 3_600_000;
const here = { deviceId: "me", allPaused: false };
const EVENT: EventTrigger = {
  kind: "event",
  event: "browserStarted",
  coalesceSeconds: 30,
  maxRunsPerHour: 1,
};
const started = (at: number) => ({ kind: "browserStarted" as const, at });
const skipped = (at: number) => ({
  failed: false,
  skipped: true,
  result: { status: TASK_RESULT.unchanged, at },
});

test("an event run held back by the hourly cap is armed for when the cap frees up", async () => {
  const now = Date.now();
  const item = task({ trigger: EVENT });
  const state: TaskState = {
    failures: 0,
    approved: approvalOf(item, 0),
    retrying: true,
    nextRunAt: now,
    eventRuns: [now - 5_000],
    events: withEvent(undefined, started(now - 60_000)),
  };
  const env = await schedulerEnv({ tasks: [item], states: { t1: state } });
  assert.equal(runnableAt(item, state, here, now), now - 5_000 + HOUR);
  await armTasks();
  assert.equal(env.runs.length, 0);
  assert.equal(env.alarms.get("task:t1")?.scheduledTime, now - 5_000 + HOUR);
});

test("events during a skipped run wait their own gather time; a lone skipped batch waits for the next event", async () => {
  const now = 1_800_000_000_000;
  const item = task({ trigger: { ...EVENT, maxRunsPerHour: 0 } });
  await schedulerEnv({ tasks: [item] });
  const running = {
    startedAt: now,
    attempt: 1,
    events: withEvent(undefined, started(now - 60_000)),
  };
  const more = afterRun(
    item,
    {
      failures: 0,
      running,
      events: withEvent(undefined, started(now + 1_000)),
    },
    skipped(now + 2_000),
    now + 2_000,
  ).state;
  assert.equal(more.events?.count, 2);
  assert.equal(more.nextRunAt, now + 31_000);
  const alone = afterRun(
    item,
    { failures: 0, running },
    skipped(now + 2_000),
    now + 2_000,
  ).state;
  assert.equal(alone.events?.held, true);
  assert.equal(
    runnableAt(
      item,
      { ...alone, approved: approvalOf(item, 0) },
      here,
      now + 2_000,
    ),
    undefined,
  );
  const woken = withEvent(alone.events, started(now + 9_000));
  assert.equal(woken.held, undefined);
  assert.equal(woken.since, now + 9_000);
  assert.equal(woken.count, 2);
});

test("a run started under an older definition leaves the new schedule alone", async () => {
  let release = () => {};
  const once = task({ trigger: { kind: "once", at: Date.now() - 1_000 } });
  await schedulerEnv({
    tasks: [once],
    run: () => new Promise((resolve) => (release = () => resolve(reported()))),
  });
  const running = runTask("t1", { manual: true });
  await settle();
  const later = Date.now() + HOUR;
  await updateTask("t1", { trigger: { kind: "once", at: later } });
  release();
  await running;
  const state = (await storage.taskStates.get()).t1;
  assert.equal(state.running, undefined);
  assert.equal(state.lastRunAt, undefined);
  assert.equal(state.nextRunAt, later);
});

test("pausing, resuming or renaming does not allow a pending synced change; a local edit of it does", async () => {
  const synced = task({ prompt: "Changed on another device" });
  await schedulerEnv({
    tasks: [synced],
    states: { t1: { failures: 0, approved: approvalOf(task(), 0) } },
  });
  await updateTask("t1", { enabled: false });
  await updateTask("t1", { enabled: true });
  await updateTask("t1", { title: "Renamed" });
  let [current] = await storage.tasks.get();
  let state = (await storage.taskStates.get()).t1;
  assert.equal(idleReason(current, state, here), "needsOk");
  await updateTask("t1", { prompt: "My own words" });
  [current] = await storage.tasks.get();
  state = (await storage.taskStates.get()).t1;
  assert.equal(idleReason(current, state, here), undefined);
});

test("allowing a changed watch instruction drops its baseline", async () => {
  const watch = task({
    trigger: { kind: "watch", url: "https://a.test/", everyMinutes: 5 },
  });
  await schedulerEnv({
    tasks: [{ ...watch, prompt: "A new condition" }],
    states: {
      t1: {
        failures: 0,
        approved: approvalOf(watch, 0),
        conditionMet: true,
        baseline: { hash: "h", text: "x", at: 1 },
      },
    },
  });
  await approveTask("t1");
  const state = (await storage.taskStates.get()).t1;
  assert.equal(state.baseline, undefined);
  assert.equal(state.conditionMet, undefined);
});

test("a task takes over a new page only when its own acting step navigated once", async () => {
  await schedulerEnv({ tabs: [{ id: 3 }] });
  countPageCommits();
  const commit = () =>
    (
      chrome.webNavigation.onCommitted as unknown as { emit(d: unknown): void }
    ).emit({ tabId: 3, frameId: 0 });
  const act = { effects: "act" } as ToolDefinition;
  const read = { effects: "read" } as ToolDefinition;
  const guard: PageGuard = { tabId: 3, generation: 0 };
  startCall(guard);
  guard.reached = true;
  commit();
  await settle();
  await endCall(guard, { tool: read, input: {}, failed: false });
  assert.equal(guard.generation, 0);
  startCall(guard);
  await endCall(guard, { tool: act, input: {}, failed: false });
  assert.equal(guard.generation, 0);
  guard.generation = 1;
  startCall(guard);
  guard.reached = true;
  commit();
  await settle();
  await endCall(guard, { tool: act, input: {}, failed: false });
  assert.equal(guard.generation, 2);
});

test("an outage of another provider right after one is told again", () => {
  const now = 1_800_000_000_000;
  const outage = (providerId: string) => ({
    ...skipped(now),
    outage: { kind: REPLY_FAILURE.offline, providerId },
  });
  const first = afterRun(task(), { failures: 0 }, outage("p1"), now);
  const second = afterRun(task(), first.state, outage("p2"), now + 10);
  assert.equal(second.notice, "modelOutage");
  assert.equal(second.state.modelOutage?.at, now + 10);
  assert.equal(
    afterRun(task(), second.state, outage("p2"), now + 20).notice,
    null,
  );
});
