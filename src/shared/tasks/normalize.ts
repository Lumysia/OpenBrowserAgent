import { DEFAULT_AGENT_ID } from "../agents";
import { normalizeReplyFailure } from "../reply-failure";
import { cutText } from "../text-limit";
import {
  clampInt,
  finiteNumber,
  isRecord,
  oneOf,
  trimmedString,
} from "../values";
import { DEFAULT_CLOCK_TIME, calendarDateText, clockTimeText } from "./clock";
import {
  isTaskEventKind,
  normalizeEventRuns,
  normalizeEventTrigger,
  normalizePendingEvents,
} from "./events";
import {
  INTERVAL_UNITS,
  LAST_DAY_OF_MONTH,
  REPEAT_FREQUENCIES,
  TASK_LIMITS,
  TASK_PAUSE,
  TASK_RESULT,
  TRIGGER_FIELDS,
  TRIGGER_KINDS,
  UNKNOWN_TRIGGER,
  type KnownTrigger,
  type RepeatTrigger,
  type ScheduledTask,
  type TriggerKind,
  type EarlierRun,
  type TaskApproval,
  type TaskDevice,
  type TaskResultStatus,
  type TaskState,
  type TaskStates,
  type TaskTrigger,
} from "./types";

function clockTime(value: unknown) {
  return clockTimeText(trimmedString(value)) ?? DEFAULT_CLOCK_TIME;
}

function integerSet(value: unknown, accepts: (item: number) => boolean) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map(Number)
        .filter((item) => Number.isInteger(item) && accepts(item)),
    ),
  ].sort((a, b) => a - b);
}

const monthDayOrder = (day: number) =>
  day === LAST_DAY_OF_MONTH ? Number.MAX_SAFE_INTEGER : day;

function weekdaySet(value: unknown) {
  return integerSet(value, (day) => day >= 0 && day < 7);
}

export function clockTimes(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.flatMap((item) => clockTimeText(trimmedString(item)) ?? []),
    ),
  ]
    .sort()
    .slice(0, TASK_LIMITS.maxTimesPerDay);
}

function repeatTrigger(
  value: Record<string, unknown>,
): RepeatTrigger | undefined {
  const start = finiteNumber(value.start);
  if (start === undefined) return undefined;
  const frequency = value.frequency as RepeatTrigger["frequency"];
  const until = finiteNumber(value.until);
  const untilDate = calendarDateText(trimmedString(value.untilDate));
  const count =
    value.count === undefined
      ? undefined
      : clampInt(value.count, {
          fallback: 1,
          min: 1,
          max: TASK_LIMITS.maxRepeatCount,
        });
  const times = clockTimes(value.times);
  const weekdays = weekdaySet(value.weekdays);
  const monthDays = integerSet(
    value.monthDays,
    (day) => day === LAST_DAY_OF_MONTH || (day >= 1 && day <= 31),
  ).sort((a, b) => monthDayOrder(a) - monthDayOrder(b));
  const calendar = frequency !== "minutes" && frequency !== "hours";
  return {
    kind: "repeat",
    frequency,
    interval: clampInt(value.interval, {
      fallback: 1,
      min: 1,
      max: TASK_LIMITS.maxIntervalCount,
    }),
    ...(calendar ? { times: times.length ? times : [DEFAULT_CLOCK_TIME] } : {}),
    ...(frequency === "weeks"
      ? { weekdays: weekdays.length ? weekdays : [1] }
      : {}),
    ...(frequency === "months"
      ? { monthDays: monthDays.length ? monthDays : [1] }
      : {}),
    start,
    ...(until !== undefined ? { until } : {}),
    ...(untilDate ? { untilDate } : {}),
    ...(count !== undefined ? { count } : {}),
  };
}

export function watchableUrl(value: unknown) {
  const text = trimmedString(value);
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : "";
  } catch {
    return "";
  }
}

const KNOWN_VARIANT = new Map<
  unknown,
  (value: Record<string, unknown>) => boolean
>([
  ["event", (value) => isTaskEventKind(value.event)],
  [
    "repeat",
    (value) =>
      (REPEAT_FREQUENCIES as readonly unknown[]).includes(value.frequency),
  ],
]);

export function normalizeTrigger(value: unknown): TaskTrigger | undefined {
  if (!isRecord(value)) return undefined;
  const extra = Object.fromEntries(
    Object.entries(value).filter(
      ([key]) => !(TRIGGER_FIELDS as readonly string[]).includes(key),
    ),
  );
  const { storedKind: rewrittenKind, ...fields } = value;
  if (
    value.kind === UNKNOWN_TRIGGER &&
    (TRIGGER_KINDS as readonly unknown[]).includes(rewrittenKind)
  ) {
    const restored = normalizeTrigger({ ...fields, kind: rewrittenKind });
    if (restored) return restored;
  }
  const kind = oneOf(TRIGGER_KINDS, value.kind, "once");
  const knowsVariant = KNOWN_VARIANT.get(value.kind);
  if (knowsVariant && !knowsVariant(value))
    return { ...fields, kind: UNKNOWN_TRIGGER, storedKind: String(value.kind) };
  if (value.kind !== kind) {
    const storedKind =
      value.kind === UNKNOWN_TRIGGER
        ? trimmedString(value.storedKind) || UNKNOWN_TRIGGER
        : trimmedString(value.kind);
    return storedKind
      ? { ...extra, kind: UNKNOWN_TRIGGER, storedKind }
      : undefined;
  }
  const known = knownTrigger(kind, value);
  return known && ({ ...extra, ...known } as TaskTrigger);
}

function knownTrigger(
  kind: TriggerKind,
  value: Record<string, unknown>,
): KnownTrigger | undefined {
  const count = (fallback: number, min: number) =>
    clampInt(value.every, {
      fallback,
      min,
      max: TASK_LIMITS.maxIntervalCount,
    });
  switch (kind) {
    case "once": {
      const at = finiteNumber(value.at);
      return at === undefined ? undefined : { kind, at };
    }
    case "interval": {
      const unit = oneOf(INTERVAL_UNITS, value.unit, "hours");
      return { kind, unit, every: count(1, 1) };
    }
    case "daily":
      return { kind, time: clockTime(value.time) };
    case "weekly": {
      const days = weekdaySet(value.days);
      return {
        kind,
        time: clockTime(value.time),
        days: days.length ? days : [1],
      };
    }
    case "repeat":
      return repeatTrigger(value);
    case "watch": {
      const url = watchableUrl(value.url);
      if (!url) return undefined;
      const selector = trimmedString(value.selector);
      return {
        kind,
        url,
        ...(selector ? { selector } : {}),
        everyMinutes: clampInt(value.everyMinutes, {
          fallback: TASK_LIMITS.defaultWatchMinutes,
          min: TASK_LIMITS.minWatchMinutes,
          max: 24 * 60,
        }),
      };
    }
    case "event":
      return normalizeEventTrigger(value);
  }
}

export function normalizeTask(value: unknown): ScheduledTask | undefined {
  if (!isRecord(value)) return undefined;
  const id = trimmedString(value.id);
  const trigger = normalizeTrigger(value.trigger);
  if (!id || !trigger) return undefined;
  const createdAt = finiteNumber(value.createdAt, 0);
  const task: ScheduledTask = {
    ...(value as Partial<ScheduledTask>),
    id,
    title: cutText(trimmedString(value.title), {
      maxChars: TASK_LIMITS.titleChars,
    }),
    prompt: trimmedString(value.prompt).slice(0, TASK_LIMITS.promptChars),
    agentId: trimmedString(value.agentId) || DEFAULT_AGENT_ID,
    trigger,
    deviceId: trimmedString(value.deviceId),
    enabled: value.enabled !== false,
    createdAt,
    updatedAt: finiteNumber(value.updatedAt, createdAt),
  };
  if (value.readOnly === true) task.readOnly = true;
  else delete task.readOnly;
  return task;
}

export function normalizeTasks(value: unknown): ScheduledTask[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    const task = normalizeTask(item);
    if (!task || seen.has(task.id)) return [];
    seen.add(task.id);
    return [task];
  });
}

export function normalizeTaskDevices(value: unknown): TaskDevice[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = trimmedString(item.id);
    if (!id) return [];
    return [
      {
        ...(item as Partial<TaskDevice>),
        id,
        name: trimmedString(item.name) || id.slice(0, 8),
        seenAt: finiteNumber(item.seenAt, 0),
      },
    ];
  });
}

const RESULT_STATUSES = Object.values(TASK_RESULT);
const PAUSES = Object.values(TASK_PAUSE);

function normalizeState(value: unknown): TaskState {
  const item = isRecord(value) ? value : {};
  const running = isRecord(item.running) ? item.running : undefined;
  const result = isRecord(item.lastResult) ? item.lastResult : undefined;
  const baseline = isRecord(item.baseline) ? item.baseline : undefined;
  return {
    nextRunAt: finiteNumber(item.nextRunAt),
    lastRunAt: finiteNumber(item.lastRunAt),
    scheduleCursor: finiteNumber(item.scheduleCursor),
    running: running
      ? {
          chatId: trimmedString(running.chatId) || undefined,
          startedAt: finiteNumber(running.startedAt, 0),
          attempt: clampInt(running.attempt, { fallback: 1, min: 1 }),
          ...optionalEvents(running.events),
        }
      : undefined,
    lastResult:
      result && RESULT_STATUSES.includes(result.status as never)
        ? {
            status: result.status as TaskResultStatus,
            at: finiteNumber(result.at, 0),
            chatId: trimmedString(result.chatId) || undefined,
            summary: trimmedString(result.summary) || undefined,
          }
        : undefined,
    retrying: item.retrying === true || undefined,
    unseen: item.unseen === true || undefined,
    failures: clampInt(item.failures, { fallback: 0, min: 0 }),
    pausedBy: PAUSES.includes(item.pausedBy as never)
      ? (item.pausedBy as TaskState["pausedBy"])
      : undefined,
    baseline:
      baseline && typeof baseline.hash === "string"
        ? {
            hash: baseline.hash,
            text: String(baseline.text ?? "").slice(
              0,
              TASK_LIMITS.baselineChars,
            ),
            ...(typeof baseline.tail === "string"
              ? { tail: baseline.tail.slice(-TASK_LIMITS.baselineChars) }
              : {}),
            ...(typeof baseline.lines === "string"
              ? { lines: baseline.lines }
              : {}),
            at: finiteNumber(baseline.at, 0),
          }
        : undefined,
    earlierRuns: normalizeEarlierRuns(item.earlierRuns),
    conditionMet: item.conditionMet === true || undefined,
    modelOutage: normalizeOutage(item.modelOutage),
    events: normalizePendingEvents(item.events),
    eventRuns: normalizeEventRuns(item.eventRuns),
    approved: normalizeApproval(item.approved),
    okNotified: trimmedString(item.okNotified) || undefined,
    tabId: finiteNumber(item.tabId),
  };
}

function normalizeEarlierRuns(value: unknown): EarlierRun[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const runs = value.flatMap((run): EarlierRun[] => {
    if (!isRecord(run) || !RESULT_STATUSES.includes(run.status as never))
      return [];
    const answer = trimmedString(run.answer).slice(
      0,
      TASK_LIMITS.earlierRunChars,
    );
    return answer
      ? [
          {
            at: finiteNumber(run.at, 0),
            status: run.status as TaskResultStatus,
            answer,
          },
        ]
      : [];
  });
  return runs.length ? runs.slice(0, TASK_LIMITS.earlierRuns) : undefined;
}

function normalizeOutage(value: unknown): TaskState["modelOutage"] {
  if (!isRecord(value)) return undefined;
  const failure = normalizeReplyFailure(value.failure);
  if (!failure) return undefined;
  const chatId = trimmedString(value.chatId);
  return {
    failure,
    at: finiteNumber(value.at, 0),
    ...(chatId ? { chatId } : {}),
  };
}

function approvedTrigger(value: unknown): TaskTrigger | undefined {
  if (!isRecord(value) || value.kind !== UNKNOWN_TRIGGER)
    return normalizeTrigger(value);
  return {
    kind: UNKNOWN_TRIGGER,
    storedKind: trimmedString(value.storedKind) || UNKNOWN_TRIGGER,
  };
}

function normalizeApproval(value: unknown): TaskApproval | undefined {
  if (!isRecord(value)) return undefined;
  const trigger = approvedTrigger(value.trigger);
  if (!trigger || typeof value.prompt !== "string") return undefined;
  return {
    prompt: value.prompt,
    trigger,
    agentId: trimmedString(value.agentId),
    enabled: value.enabled === true,
    ...(value.readOnly === true ? { readOnly: true } : {}),
    at: finiteNumber(value.at, 0),
  };
}

export function normalizeTaskStates(value: unknown): TaskStates {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).map(([id, state]) => [id, normalizeState(state)]),
  );
}

export function taskState(states: TaskStates, id: string): TaskState {
  return states[id] ?? { failures: 0 };
}

function optionalEvents(value: unknown) {
  const events = normalizePendingEvents(value);
  return events ? { events } : {};
}
