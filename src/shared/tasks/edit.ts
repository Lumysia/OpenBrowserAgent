import { storage, removeById, updateById } from "../storage";
import { localIsoTime } from "../local-time";
import { sameJson } from "../sync/codec";
import {
  approvalOf,
  scheduleReset,
  type ScheduleReset,
  sameDefinition,
  taskApproved,
} from "./approval";
import type { EventTrigger } from "./events";
import { normalizeTask } from "./normalize";
import { sameSchedule } from "./schedule-spec";
import {
  isKnownTrigger,
  type RepeatTrigger,
  type ScheduledTask,
  type TaskState,
  type TaskTrigger,
} from "./types";

export type TaskDraft = Pick<
  ScheduledTask,
  "title" | "prompt" | "agentId" | "trigger"
> &
  Partial<Pick<ScheduledTask, "deviceId" | "enabled" | "readOnly">>;

export async function createTask(draft: TaskDraft) {
  const now = Date.now();
  const deviceId = draft.deviceId || (await storage.taskDeviceId.get());
  const task = normalizeTask({
    ...draft,
    id: crypto.randomUUID(),
    deviceId,
    enabled: draft.enabled !== false,
    createdAt: now,
    updatedAt: now,
  });
  if (!task || !isKnownTrigger(task.trigger)) return undefined;
  await updateTaskState(task.id, (state) => ({
    ...state,
    approved: approvalOf(task, now),
  }));
  await storage.tasks.update((tasks) => [...tasks, task]);
  return task;
}

export type TaskPatch = Partial<
  Omit<ScheduledTask, "id" | "createdAt" | "updatedAt">
>;

export function editedTask(
  task: ScheduledTask,
  patch: TaskPatch,
  now: number,
): { task: ScheduledTask; changed: boolean } | undefined {
  const trigger =
    patch.trigger && sameSchedule(patch.trigger, task.trigger)
      ? task.trigger
      : patch.trigger;
  const next = normalizeTask({
    ...task,
    ...patch,
    ...(trigger ? { trigger } : {}),
    id: task.id,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  });
  if (!next) return undefined;
  if (patch.trigger && !isKnownTrigger(next.trigger)) return undefined;
  const changed = !sameJson(next, task);
  return {
    task: changed ? { ...next, updatedAt: now } : task,
    changed,
  };
}

export async function updateTask(id: string, patch: TaskPatch) {
  const current = (await storage.tasks.get()).find((task) => task.id === id);
  if (!current) return undefined;
  const now = Date.now();
  const edit = editedTask(current, patch, now);
  if (!edit) return undefined;
  const ownsDefinition = !sameDefinition(edit.task, current);
  await updateTaskState(id, (state) => {
    const approves = ownsDefinition || taskApproved(current, state);
    const reset = approves
      ? scheduleReset(state.approved ?? current, edit.task)
      : scheduleReset(current, edit.task);
    return {
      ...state,
      ...RESETS[reset],
      approved: approves ? approvalOf(edit.task, now) : state.approved,
    };
  });
  if (!edit.changed) return current;
  return updateById(
    storage.tasks,
    id,
    (task) => editedTask(task, patch, now)?.task ?? task,
  );
}

export async function moveTaskHere(id: string) {
  const deviceId = await storage.taskDeviceId.get();
  if (!deviceId) return undefined;
  const now = Date.now();
  return updateById(
    storage.tasks,
    id,
    (task) => editedTask(task, { deviceId }, now)?.task ?? task,
  );
}

const OBSERVATION = {
  baseline: undefined,
  conditionMet: undefined,
} satisfies Partial<TaskState>;

const RESETS: Record<ScheduleReset, Partial<TaskState>> = {
  none: {},
  observation: OBSERVATION,
  schedule: {
    ...OBSERVATION,
    nextRunAt: undefined,
    lastRunAt: undefined,
    scheduleCursor: undefined,
    events: undefined,
  },
};

export async function approveTask(id: string) {
  const task = (await storage.tasks.get()).find((item) => item.id === id);
  if (!task) return false;
  await updateTaskState(id, (state) => ({
    ...state,
    ...RESETS[scheduleReset(state.approved, task)],
    approved: approvalOf(task, Date.now()),
    okNotified: undefined,
  }));
  return true;
}

export async function discardTask(id: string) {
  const task = (await storage.tasks.get()).find((item) => item.id === id);
  if (!task) return false;
  const { approved } = (await storage.taskStates.get())[id] ?? {};
  if (!approved || !isKnownTrigger(approved.trigger)) return deleteTask(id);
  const definition = {
    prompt: approved.prompt,
    trigger: approved.trigger,
    agentId: approved.agentId,
    readOnly: approved.readOnly === true,
  };
  const same = sameJson(definition, {
    prompt: task.prompt,
    trigger: task.trigger,
    agentId: task.agentId,
    readOnly: task.readOnly === true,
  });
  return !!(await updateTask(
    id,
    same ? { enabled: false } : { ...definition, enabled: approved.enabled },
  ));
}

export async function deleteTask(id: string) {
  const removed = await removeById(storage.tasks, id);
  await dropTaskStates([id]);
  return removed;
}

export function dropTaskStates(ids: string[]) {
  return storage.taskStates.update((states) =>
    ids.some((id) => id in states)
      ? Object.fromEntries(
          Object.entries(states).filter(([id]) => !ids.includes(id)),
        )
      : states,
  );
}

export function updateTaskState(
  id: string,
  change: (state: TaskState) => TaskState,
) {
  return storage.taskStates.update((states) => ({
    ...states,
    [id]: change(states[id] ?? { failures: 0 }),
  }));
}

export function describeTrigger(trigger: TaskTrigger) {
  switch (trigger.kind) {
    case "once":
      return `once at ${localIsoTime(trigger.at)}`;
    case "interval":
      return `every ${trigger.every} ${trigger.unit}`;
    case "daily":
      return `every day at ${trigger.time} local time`;
    case "weekly":
      return `every week on days ${trigger.days.join(", ")} (0 = Sunday) at ${trigger.time} local time`;
    case "repeat":
      return describeRepeat(trigger);
    case "unknown":
      return `a schedule of kind "${trigger.storedKind}" from a newer version of the extension; it does not run here`;
    case "event":
      return describeEvent(trigger);
    case "watch":
      return `watch ${trigger.url}${trigger.selector ? ` (part ${trigger.selector})` : ""} every ${trigger.everyMinutes} minutes`;
  }
}

function describeRepeat(trigger: RepeatTrigger) {
  const every =
    trigger.interval === 1
      ? `every ${trigger.frequency.replace(/s$/, "")}`
      : `every ${trigger.interval} ${trigger.frequency}`;
  const on = trigger.weekdays
    ? ` on days ${trigger.weekdays.join(", ")} (0 = Sunday)`
    : trigger.monthDays
      ? ` on days of the month ${trigger.monthDays.join(", ")} (-1 = last day)`
      : "";
  const at = trigger.times ? ` at ${trigger.times.join(", ")} local time` : "";
  const until = [
    ...(trigger.untilDate
      ? [`, until the end of ${trigger.untilDate} local time`]
      : []),
    ...(trigger.until !== undefined
      ? [`, until ${localIsoTime(trigger.until)}`]
      : []),
  ].join("");
  const count =
    trigger.count !== undefined
      ? `, ${trigger.count} runs in all counted from ${localIsoTime(trigger.start)}`
      : "";
  return `${every}${on}${at}${until}${count}`;
}

function describeEvent(trigger: EventTrigger) {
  const pattern = trigger.urlPattern ? ` matching ${trigger.urlPattern}` : "";
  const when = {
    pageLoaded: `when a page${pattern} finishes loading in a tab`,
    browserStarted: "when the browser starts",
    downloadFinished: `when a download${pattern} finishes`,
  }[trigger.event];
  const cap = trigger.maxRunsPerHour
    ? `at most ${trigger.maxRunsPerHour} runs an hour`
    : "no hourly cap";
  return `${when} (events within ${trigger.coalesceSeconds} s start one run; ${cap})`;
}
