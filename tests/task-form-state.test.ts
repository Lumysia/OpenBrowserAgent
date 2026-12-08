import assert from "node:assert/strict";
import { test } from "node:test";
import {
  draftFromForm,
  formFor,
} from "../entrypoints/sidepanel/tasks/task-form-state";
import type { RepeatTrigger, ScheduledTask } from "../src/shared/tasks/types";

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

test("the form saves several times, a month day and an end, and reads them back", () => {
  const base = { ...formFor(task, undefined, defaults), readOnly: false };
  assert.deepEqual(base.times, ["09:00"]);
  assert.equal(base.ends, "never");
  const monthly = draftFromForm({
    ...base,
    kind: "monthly",
    times: ["09:00", "18:30"],
    monthDays: ["15", "-1"],
    ends: "count",
    count: "4",
    scheduleEdited: true,
    endsModeEdited: true,
  });
  assert.ok("draft" in monthly);
  const trigger = monthly.draft.trigger;
  assert.equal(trigger.kind, "repeat");
  const back = formFor({ ...task, trigger }, undefined, defaults);
  assert.deepEqual(
    [back.kind, back.times, back.monthDays, back.ends, back.count],
    ["monthly", ["09:00", "18:30"], ["15", "-1"], "count", "4"],
  );
  assert.deepEqual(
    draftFromForm({
      ...base,
      ends: "until",
      until: "2001-01-01",
      endsModeEdited: true,
    }),
    { error: "invalidUntil" },
  );
  const plain = draftFromForm({ ...base, ends: "never" });
  assert.ok("draft" in plain);
  assert.deepEqual(plain.draft.trigger, task.trigger);
});

test("saving without touching the schedule keeps it exactly; changed times keep the bounds", () => {
  const exact: ScheduledTask = {
    ...task,
    trigger: {
      kind: "repeat",
      frequency: "days",
      interval: 1,
      times: ["09:00"],
      start: 5,
      until: Date.UTC(2030, 0, 1, 14, 15),
      count: 7,
    },
  };
  const form = { ...formFor(exact, undefined, defaults), title: "Renamed" };
  const kept = draftFromForm(form);
  assert.ok("draft" in kept);
  assert.equal(kept.draft.trigger, exact.trigger);
  const retimed = draftFromForm({
    ...form,
    times: ["09:00", "21:00"],
    scheduleEdited: true,
  });
  assert.ok("draft" in retimed);
  const trigger = retimed.draft.trigger as RepeatTrigger;
  assert.deepEqual(
    [trigger.times, trigger.until, trigger.count],
    [["09:00", "21:00"], Date.UTC(2030, 0, 1, 14, 15), 7],
  );
  const dated = draftFromForm({
    ...form,
    ends: "until",
    until: "2030-02-01",
    endsModeEdited: true,
  });
  assert.ok("draft" in dated);
  const ends = dated.draft.trigger as RepeatTrigger;
  assert.deepEqual(
    [ends.untilDate, ends.until, ends.count],
    ["2030-02-01", undefined, undefined],
  );
});

test("changing only the run count keeps an end the user never touched", () => {
  const bounded: ScheduledTask = {
    ...task,
    trigger: {
      kind: "repeat",
      frequency: "days",
      interval: 1,
      times: ["09:00"],
      start: 5,
      until: Date.UTC(2030, 0, 1, 14, 15),
      count: 5,
    },
  };
  const form = formFor(bounded, undefined, defaults);
  const recounted = draftFromForm({ ...form, count: "6", countEdited: true });
  assert.ok("draft" in recounted);
  const trigger = recounted.draft.trigger as RepeatTrigger;
  assert.deepEqual(
    [trigger.count, trigger.until],
    [6, Date.UTC(2030, 0, 1, 14, 15)],
  );
  const switched = draftFromForm({
    ...form,
    ends: "never",
    endsModeEdited: true,
  });
  assert.ok("draft" in switched);
  assert.equal(switched.draft.trigger.kind, "daily");
});
