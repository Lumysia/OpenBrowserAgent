import { DEFAULT_CLOCK_TIME, clockOf } from "./clock";
import { clockTimes, normalizeTrigger } from "./normalize";
import type {
  IntervalUnit,
  KnownTrigger,
  RepeatFrequency,
  TaskTrigger,
} from "./types";

export const SCHEDULE_KINDS = [
  "once",
  "interval",
  "daily",
  "weekly",
  "monthly",
] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

export type ScheduleSpec = {
  kind: ScheduleKind;
  at?: number;
  every?: number;
  unit?: IntervalUnit;
  period?: number;
  times?: string[];
  days?: number[];
  monthDays?: number[];
  start?: number;
  until?: number;
  untilDate?: string;
  count?: number;
};

export type ScheduleBounds = Pick<
  ScheduleSpec,
  "until" | "untilDate" | "count"
>;

export function boundsOf(spec: ScheduleSpec | undefined): ScheduleBounds {
  return {
    until: spec?.until,
    untilDate: spec?.untilDate,
    count: spec?.count,
  };
}

const CALENDAR_FREQUENCY = {
  daily: "days",
  weekly: "weeks",
  monthly: "months",
} as const satisfies Record<string, RepeatFrequency>;

const KIND_OF_FREQUENCY: Record<RepeatFrequency, ScheduleKind> = {
  minutes: "interval",
  hours: "interval",
  days: "daily",
  weeks: "weekly",
  months: "monthly",
};

export function isScheduleKind(value: unknown): value is ScheduleKind {
  return (SCHEDULE_KINDS as readonly unknown[]).includes(value);
}

export function scheduleSpecOf(
  trigger: KnownTrigger,
): ScheduleSpec | undefined {
  switch (trigger.kind) {
    case "once":
      return { kind: "once", at: trigger.at };
    case "interval":
      return { kind: "interval", every: trigger.every, unit: trigger.unit };
    case "daily":
      return { kind: "daily", times: [trigger.time] };
    case "weekly":
      return { kind: "weekly", times: [trigger.time], days: trigger.days };
    case "repeat": {
      const kind = KIND_OF_FREQUENCY[trigger.frequency];
      const ends = {
        until: trigger.until,
        untilDate: trigger.untilDate,
        count: trigger.count,
      };
      if (kind === "interval")
        return {
          kind,
          every: trigger.interval,
          unit: trigger.frequency as IntervalUnit,
          start: trigger.start,
          ...ends,
        };
      return {
        kind,
        period: trigger.interval,
        times: trigger.times,
        days: trigger.weekdays,
        monthDays: trigger.monthDays,
        start: trigger.start,
        ...ends,
      };
    }
    default:
      return undefined;
  }
}

function hasEnd(spec: ScheduleSpec) {
  return (
    spec.until !== undefined ||
    spec.untilDate !== undefined ||
    spec.count !== undefined
  );
}

function plainTrigger(spec: ScheduleSpec, times: string[]) {
  if (spec.kind === "once") return { kind: "once", at: spec.at };
  if (hasEnd(spec) || (spec.period ?? 1) > 1) return undefined;
  if (spec.kind === "interval")
    return { kind: "interval", every: spec.every, unit: spec.unit };
  if (times.length !== 1) return undefined;
  if (spec.kind === "daily") return { kind: "daily", time: times[0] };
  if (spec.kind === "weekly")
    return { kind: "weekly", time: times[0], days: spec.days };
  return undefined;
}

function repeatTrigger(spec: ScheduleSpec, times: string[], now: number) {
  const start = spec.start ?? now;
  const ends = boundsOf(spec);
  if (spec.kind === "interval") {
    const unit = spec.unit ?? "hours";
    return unit === "days"
      ? {
          kind: "repeat",
          frequency: "days",
          interval: spec.every,
          times: [clockOf(start)],
          start,
          ...ends,
        }
      : {
          kind: "repeat",
          frequency: unit,
          interval: spec.every,
          start,
          ...ends,
        };
  }
  if (spec.kind === "once") return undefined;
  return {
    kind: "repeat",
    frequency: CALENDAR_FREQUENCY[spec.kind],
    interval: spec.period ?? 1,
    times,
    weekdays: spec.days,
    monthDays: spec.monthDays,
    start,
    ...ends,
  };
}

export function compileSchedule(
  spec: ScheduleSpec,
  now: number,
): KnownTrigger | undefined {
  const given = clockTimes(spec.times);
  const times = given.length ? given : [DEFAULT_CLOCK_TIME];
  const trigger = normalizeTrigger(
    plainTrigger(spec, times) ?? repeatTrigger(spec, times, now),
  );
  return trigger && trigger.kind !== "unknown" ? trigger : undefined;
}

function scheduleKey(trigger: TaskTrigger) {
  const fields: Record<string, unknown> = { ...trigger };
  delete fields.start;
  return JSON.stringify(
    Object.keys(fields)
      .sort()
      .map((key) => [key, fields[key]]),
  );
}

export function sameSchedule(a: TaskTrigger, b: TaskTrigger) {
  return scheduleKey(a) === scheduleKey(b);
}
