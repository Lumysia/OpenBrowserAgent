import { MINUTE_MS, calendarDateText } from "../../shared/tasks/clock";
import { TASK_EVENT_KINDS, eventAvailable } from "../../shared/tasks/events";
import { normalizeTrigger } from "../../shared/tasks/normalize";
import {
  compileSchedule,
  isScheduleKind,
  scheduleSpecOf,
  type ScheduleSpec,
} from "../../shared/tasks/schedule-spec";
import {
  TRIGGER_FIELDS,
  isKnownTrigger,
  type TaskTrigger,
} from "../../shared/tasks/types";
import { trimmedString } from "../../shared/values";

type Input = Record<string, unknown>;
type TriggerInput = { trigger?: TaskTrigger; error?: string };

const SCHEDULE_FIELDS = [
  "at",
  "inMinutes",
  "every",
  "unit",
  "time",
  "times",
  "days",
  "monthDays",
  "until",
  "count",
] as const;

function currentKind(current?: TaskTrigger) {
  if (!current || !isKnownTrigger(current)) return current?.kind;
  return scheduleSpecOf(current)?.kind ?? current.kind;
}

function localTime(value: unknown, field: string) {
  const text = trimmedString(value);
  const at = Date.parse(calendarDateText(text) ? `${text}T00:00` : text);
  if (!Number.isFinite(at))
    return {
      error: `${field} must be a local date or date and time such as 2026-05-01T09:00.`,
    };
  return { at };
}

function onceAt(input: Input, kind: string): { at?: number; error?: string } {
  if (input.inMinutes !== undefined) {
    if (input.at !== undefined)
      return { error: "Give at or inMinutes, not both." };
    if (kind !== "once") return { error: "inMinutes is only for kind once." };
    const minutes = input.inMinutes;
    if (typeof minutes !== "number" || !(minutes > 0))
      return { error: "inMinutes must be a number of minutes above 0." };
    return { at: Date.now() + minutes * MINUTE_MS };
  }
  if (input.at === undefined) return {};
  const parsed = localTime(input.at, "at");
  return "error" in parsed ? parsed : { at: parsed.at };
}

function endsFrom(input: Input): Partial<ScheduleSpec> | { error: string } {
  const ends: Partial<ScheduleSpec> = {};
  if (input.until !== undefined) {
    ends.until = undefined;
    ends.untilDate = undefined;
    const text = trimmedString(input.until);
    const date = calendarDateText(text);
    if (date) ends.untilDate = date;
    else if (text) {
      const parsed = localTime(text, "until");
      if ("error" in parsed) return { error: parsed.error ?? "" };
      ends.until = parsed.at;
    }
  }
  if (input.count !== undefined) {
    const count = Number(input.count);
    if (!Number.isInteger(count) || count < 0)
      return {
        error: "count must be a whole number of runs, or 0 for no limit.",
      };
    ends.count = count || undefined;
  }
  return ends;
}

function scheduleInput(
  input: Input,
  kind: ScheduleSpec["kind"],
  current: TaskTrigger | undefined,
  now: number,
): TriggerInput {
  const base =
    current && isKnownTrigger(current) && currentKind(current) === kind
      ? scheduleSpecOf(current)
      : undefined;
  const at = onceAt(input, kind);
  if (at.error) return { error: at.error };
  const ends = endsFrom(input);
  if ("error" in ends) return { error: ends.error };
  const calendar = kind === "daily" || kind === "weekly" || kind === "monthly";
  const every = input.every === undefined ? undefined : Number(input.every);
  const spec: ScheduleSpec = {
    ...base,
    kind,
    ...(at.at !== undefined ? { at: at.at } : {}),
    ...(every !== undefined ? (calendar ? { period: every } : { every }) : {}),
    ...(input.unit !== undefined
      ? { unit: input.unit as ScheduleSpec["unit"] }
      : {}),
    ...(Array.isArray(input.times)
      ? { times: input.times.map(String) }
      : input.time !== undefined
        ? { times: [String(input.time)] }
        : {}),
    ...(Array.isArray(input.days) ? { days: input.days.map(Number) } : {}),
    ...(Array.isArray(input.monthDays)
      ? { monthDays: input.monthDays.map(Number) }
      : {}),
    ...ends,
    start: undefined,
  };
  if (kind === "once" && spec.at === undefined)
    return { error: "Give at or inMinutes for kind once." };
  const trigger = compileSchedule(spec, now);
  if (!trigger) return { error: "Give a valid schedule: kind and its fields." };
  return { trigger };
}

export function triggerFromInput(
  input: Input,
  current?: TaskTrigger,
  now = Date.now(),
): TriggerInput {
  const kind = trimmedString(input.kind) || currentKind(current);
  const givesSchedule = SCHEDULE_FIELDS.some(
    (field) => input[field] !== undefined,
  );
  if (isScheduleKind(kind)) {
    if (!input.kind && !givesSchedule) return {};
    return scheduleInput(input, kind, current, now);
  }
  const given = TRIGGER_FIELDS.filter((field) => input[field] !== undefined);
  if (!given.length) return {};
  if (input.inMinutes !== undefined)
    return { error: "inMinutes is only for kind once." };
  const fields: Input = Object.fromEntries(
    given.map((field) => [field, input[field]]),
  );
  const base = !fields.kind || fields.kind === current?.kind ? current : {};
  const trigger = normalizeTrigger({ ...base, ...fields });
  if (!trigger || trigger.kind === "unknown")
    return {
      error:
        kind === "watch"
          ? "url must be an http(s) page address."
          : kind === "event"
            ? `event must be one of ${TASK_EVENT_KINDS.join(", ")}; pageLoaded needs urlPattern.`
            : "Give a valid schedule: kind and its fields.",
    };
  if (trigger.kind === "event" && !eventAvailable(trigger.event))
    return {
      error: `This browser cannot report the ${trigger.event} event, so the task would never start here.`,
    };
  return { trigger };
}
