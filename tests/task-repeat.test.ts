process.env.TZ = "America/New_York";

import assert from "node:assert/strict";
import test from "node:test";
import { endOfLocalDay } from "../src/shared/tasks/clock";
import { normalizeTrigger } from "../src/shared/tasks/normalize";
import {
  nextRunAt,
  scheduleEnded,
  waitsForProvider,
} from "../src/shared/tasks/schedule";
import type { ReplyFailure } from "../src/shared/reply-failure";
import {
  compileSchedule,
  sameSchedule,
  scheduleSpecOf,
} from "../src/shared/tasks/schedule-spec";
import {
  TRIGGER_FIELDS,
  type KnownTrigger,
  type RepeatTrigger,
  type ScheduledTask,
} from "../src/shared/tasks/types";
import { getMessages } from "../src/shared/i18n";
import { approvalOf } from "../src/shared/tasks/approval";
import { afterRun, plannedRunAt } from "../src/shared/tasks/lifecycle";
import {
  scheduleText,
  taskStatus,
} from "../entrypoints/sidepanel/tasks/task-display";

const local = (...parts: [number, number, number, number?, number?]) =>
  new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    parts[3] ?? 0,
    parts[4] ?? 0,
  ).getTime();
const HOUR = 3_600_000;

function repeat(fields: Partial<RepeatTrigger>) {
  const trigger = normalizeTrigger({ kind: "repeat", ...fields });
  assert.equal(trigger?.kind, "repeat");
  return trigger as RepeatTrigger;
}

function runs(trigger: KnownTrigger, from: number, limit = 12) {
  const found: number[] = [];
  let at: number | undefined = from;
  while (found.length < limit) {
    at = nextRunAt(trigger, { from: at, ran: true });
    if (at === undefined) break;
    found.push(at);
  }
  return found;
}

test("several times a day keep their clock times across a DST change", () => {
  const trigger = repeat({
    frequency: "days",
    times: ["18:00", "09:00"],
    start: local(2026, 3, 7, 12),
  });
  assert.deepEqual(trigger.times, ["09:00", "18:00"]);
  assert.deepEqual(runs(trigger, trigger.start, 4), [
    local(2026, 3, 7, 18),
    local(2026, 3, 8, 9),
    local(2026, 3, 8, 18),
    local(2026, 3, 9, 9),
  ]);
});

test("weekdays at two times until a date stop after that day", () => {
  const trigger = repeat({
    frequency: "weeks",
    weekdays: [5, 1, 2, 3, 4],
    times: ["09:00", "18:00"],
    start: local(2026, 12, 28, 8),
    until: endOfLocalDay(local(2026, 12, 31)),
  });
  const found = runs(trigger, trigger.start, 20);
  assert.equal(found.length, 8);
  assert.equal(found[0], local(2026, 12, 28, 9));
  assert.equal(found.at(-1), local(2026, 12, 31, 18));
  const task = { trigger, updatedAt: trigger.start } as ScheduledTask;
  assert.equal(
    scheduleEnded(task, { failures: 0, lastRunAt: found[6] }),
    false,
  );
  assert.equal(scheduleEnded(task, { failures: 0, lastRunAt: found[7] }), true);
});

test("a run count counts the schedule's times, missed ones too", () => {
  const trigger = repeat({
    frequency: "days",
    times: ["09:00"],
    start: local(2026, 3, 1, 10),
    count: 3,
  });
  assert.deepEqual(runs(trigger, trigger.start), [
    local(2026, 3, 2, 9),
    local(2026, 3, 3, 9),
    local(2026, 3, 4, 9),
  ]);
  assert.equal(
    nextRunAt(trigger, { from: local(2026, 3, 3, 12), ran: true }),
    local(2026, 3, 4, 9),
  );
  const hourly = repeat({
    frequency: "hours",
    interval: 2,
    start: local(2026, 3, 1, 10),
    count: 2,
  });
  assert.deepEqual(runs(hourly, hourly.start), [
    hourly.start + 2 * HOUR,
    hourly.start + 4 * HOUR,
  ]);
});

test("monthly days skip months without them; the last day fits every month", () => {
  const last = repeat({
    frequency: "months",
    monthDays: [31, -1],
    times: ["08:00"],
    start: local(2026, 1, 15),
  });
  assert.deepEqual(runs(last, last.start, 4), [
    local(2026, 1, 31, 8),
    local(2026, 2, 28, 8),
    local(2026, 3, 31, 8),
    local(2026, 4, 30, 8),
  ]);
  const thirtieth = repeat({
    frequency: "months",
    monthDays: [30],
    times: ["08:00"],
    start: local(2026, 1, 15),
  });
  assert.deepEqual(runs(thirtieth, thirtieth.start, 2), [
    local(2026, 1, 30, 8),
    local(2026, 3, 30, 8),
  ]);
});

test("every other week counts weeks from the start", () => {
  const trigger = repeat({
    frequency: "weeks",
    interval: 2,
    weekdays: [1],
    times: ["09:00"],
    start: local(2026, 1, 7),
  });
  assert.deepEqual(runs(trigger, trigger.start, 2), [
    local(2026, 1, 19, 9),
    local(2026, 2, 2, 9),
  ]);
  assert.equal(
    nextRunAt(trigger, { from: local(2031, 6, 1), ran: true }),
    runs(trigger, local(2031, 6, 1), 1)[0],
  );
});

test("the form and the tool keep the old kinds when they can say it", () => {
  const now = local(2026, 5, 1, 12);
  assert.deepEqual(
    compileSchedule({ kind: "weekly", times: ["9:00"], days: [1] }, now),
    { kind: "weekly", time: "09:00", days: [1] },
  );
  assert.deepEqual(
    compileSchedule({ kind: "interval", every: 3, unit: "hours" }, now),
    { kind: "interval", every: 3, unit: "hours" },
  );
  const twice = compileSchedule(
    { kind: "daily", times: ["09:00", "18:00"] },
    now,
  );
  assert.deepEqual(twice, {
    kind: "repeat",
    frequency: "days",
    interval: 1,
    times: ["09:00", "18:00"],
    start: now,
  });
  const ending = compileSchedule(
    { kind: "interval", every: 2, unit: "days", count: 4 },
    now,
  ) as RepeatTrigger;
  assert.deepEqual(
    [ending.frequency, ending.interval, ending.times, ending.count],
    ["days", 2, ["12:00"], 4],
  );
  const monthly = compileSchedule(
    { kind: "monthly", monthDays: [1, 15], times: ["08:30"] },
    now,
  ) as RepeatTrigger;
  assert.deepEqual(scheduleSpecOf(monthly), {
    kind: "monthly",
    period: 1,
    times: ["08:30"],
    days: undefined,
    monthDays: [1, 15],
    start: now,
    until: undefined,
    untilDate: undefined,
    count: undefined,
  });
  assert.ok(sameSchedule(monthly, { ...monthly, start: now + HOUR }));
  assert.ok(!sameSchedule(monthly, { ...monthly, count: 2 }));
});

test("schedules stored by the last release read unchanged, and an older version keeps the new fields", () => {
  const lastRelease = [
    { kind: "once", at: local(2026, 6, 1, 9) },
    { kind: "interval", every: 15, unit: "minutes" },
    { kind: "daily", time: "07:30" },
    { kind: "weekly", time: "09:00", days: [1, 3, 5] },
    { kind: "watch", url: "https://example.com/", everyMinutes: 5 },
  ];
  for (const trigger of lastRelease)
    assert.deepEqual(normalizeTrigger(trigger), trigger);
  const releasedFields = [
    "kind",
    "at",
    "every",
    "unit",
    "time",
    "days",
    "url",
    "selector",
    "everyMinutes",
  ];
  assert.deepEqual(
    TRIGGER_FIELDS.slice(0, releasedFields.length),
    releasedFields,
  );
  const stored = repeat({
    frequency: "weeks",
    weekdays: [1],
    times: ["09:00"],
    start: local(2026, 1, 1),
    until: local(2026, 2, 1),
    count: 3,
  });
  for (const field of Object.keys(stored).filter((key) => key !== "kind"))
    assert.ok(!releasedFields.includes(field), field);
});

test("the list reads a repeat schedule with its end in each language", () => {
  const trigger = repeat({
    frequency: "weeks",
    weekdays: [1, 2, 3, 4, 5],
    times: ["09:00", "18:00"],
    start: local(2026, 12, 1),
    until: endOfLocalDay(local(2026, 12, 31)),
  });
  const english = scheduleText(getMessages("en-US"), trigger);
  assert.match(english, /^Mon–Fri at 9:00.AM, 6:00.PM, until Dec 31, 2026$/);
  const chinese = scheduleText(getMessages("zh-CN"), trigger);
  assert.match(chinese, /^周一至周五 09:00、18:00，截至 2026年12月31日$/);
  const counted = scheduleText(
    getMessages("zh-TW"),
    repeat({
      frequency: "months",
      monthDays: [1, -1],
      times: ["08:00"],
      start: local(2026, 12, 1),
      count: 6,
    }),
  );
  assert.match(counted, /^每月 1 日、最後一天 上午8:00，共 6 次$/);
});

test("three or more weekdays in a row read as a range", () => {
  const t = getMessages("en-US");
  const text = (days: number[]) =>
    scheduleText(t, { kind: "weekly", time: "09:00", days });
  assert.match(text([0, 1, 2, 3, 6]), /^Mon–Wed, Sat, Sun at/);
  assert.match(text([1, 3]), /^Mon, Wed at/);
});

test("a DST gap moves a time without losing the next real one", () => {
  const trigger = repeat({
    frequency: "days",
    times: ["02:30", "03:00"],
    start: local(2026, 3, 8),
    count: 2,
  });
  assert.deepEqual(runs(trigger, trigger.start), [
    local(2026, 3, 8, 3),
    local(2026, 3, 8, 3, 30),
  ]);
});

test("an end date is the end of that day where the task runs", () => {
  const trigger = repeat({
    frequency: "days",
    times: ["18:00"],
    start: local(2026, 5, 1, 12),
    untilDate: "2026-05-03",
  });
  assert.deepEqual(runs(trigger, trigger.start), [
    local(2026, 5, 1, 18),
    local(2026, 5, 2, 18),
    local(2026, 5, 3, 18),
  ]);
  assert.equal(
    repeat({ ...trigger, untilDate: "2026-02-30" }).untilDate,
    undefined,
  );
});

test("a repeat frequency from a newer version is kept and not scheduled", () => {
  const stored = {
    kind: "repeat",
    frequency: "years",
    interval: 1,
    times: ["09:00"],
    start: 1,
    leapRule: "skip",
  };
  const trigger = normalizeTrigger(stored);
  assert.deepEqual(trigger, {
    ...stored,
    kind: "unknown",
    storedKind: "repeat",
  });
  assert.equal(nextRunAt(trigger!, { from: 0, ran: false }), undefined);
});

test("a skipped last slot of a finite schedule ends it instead of running again", () => {
  const trigger = repeat({
    frequency: "days",
    times: ["09:00"],
    start: local(2026, 3, 1, 10),
    count: 1,
  });
  const task = {
    id: "t",
    trigger,
    updatedAt: trigger.start,
    deviceId: "dev",
    enabled: true,
  } as ScheduledTask;
  const context = { deviceId: "dev", allPaused: false };
  const state = { failures: 0, approved: approvalOf(task, 0) };
  const slot = local(2026, 3, 2, 9);
  assert.equal(plannedRunAt(task, state, context), slot);
  const skipped = afterRun(
    task,
    { ...state, running: { startedAt: slot, attempt: 1 } },
    { result: { status: "failed", at: slot }, failed: false, skipped: true },
    slot + 1000,
  ).state;
  assert.equal(skipped.nextRunAt, undefined);
  assert.equal(skipped.lastRunAt, undefined);
  assert.equal(plannedRunAt(task, skipped, context), undefined);
  assert.equal(scheduleEnded(task, skipped), true);
  const outage = afterRun(
    task,
    { ...state, running: { startedAt: slot, attempt: 1 } },
    {
      result: { status: "failed", at: slot, chatId: "chat-1" },
      failed: false,
      skipped: true,
      outage: { kind: "quota" } as ReplyFailure,
    },
    slot + 1000,
  ).state;
  assert.equal(outage.modelOutage?.chatId, "chat-1");
  assert.equal(waitsForProvider(task, outage), false);
  assert.equal(
    taskStatus(getMessages("en-US"), task, outage, context, [])?.label,
    getMessages("en-US").tasks.status.done,
  );
});
