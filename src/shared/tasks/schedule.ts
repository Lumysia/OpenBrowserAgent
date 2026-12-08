import { MINUTE_MS, atClock, localDay } from "./clock";
import { nextRepeatAt } from "./repeat";
import type { ScheduledTask, TaskState, TaskTrigger } from "./types";

const UNIT_MS = { minutes: MINUTE_MS, hours: 60 * MINUTE_MS } as const;
const WEEK_SEARCH_DAYS = 8;

function nextClockTime(after: number, time: string, days?: number[]) {
  for (let offset = 0; offset < WEEK_SEARCH_DAYS; offset++) {
    const day = localDay(after, offset);
    if (days?.length && !days.includes(day.getDay())) continue;
    const candidate = atClock(day, time);
    if (candidate > after) return candidate;
  }
  return undefined;
}

export function nextRunAt(
  trigger: TaskTrigger,
  { from, ran }: { from: number; ran: boolean },
): number | undefined {
  switch (trigger.kind) {
    case "once":
      return ran ? undefined : trigger.at;
    case "interval": {
      if (trigger.unit === "days") {
        const base = new Date(from);
        base.setDate(base.getDate() + trigger.every);
        return base.getTime();
      }
      return from + trigger.every * UNIT_MS[trigger.unit];
    }
    case "daily":
      return nextClockTime(from, trigger.time);
    case "weekly":
      return nextClockTime(from, trigger.time, trigger.days);
    case "repeat":
      return nextRepeatAt(trigger, from);
    case "watch":
      return ran ? from + trigger.everyMinutes * MINUTE_MS : from;
    case "event":
    case "unknown":
      return undefined;
  }
}

export function isRecurring(trigger: TaskTrigger) {
  return trigger.kind !== "once";
}

export function scheduleFrom(task: ScheduledTask, state: TaskState) {
  const used = [state.lastRunAt, state.scheduleCursor].filter(
    (at): at is number => at !== undefined,
  );
  return used.length
    ? { from: Math.max(...used), ran: true }
    : { from: task.updatedAt, ran: false };
}

export function waitsForProvider(task: ScheduledTask, state: TaskState) {
  return !!state.modelOutage && !scheduleEnded(task, state);
}

export function scheduleEnded(task: ScheduledTask, state: TaskState) {
  const { trigger } = task;
  if (trigger.kind !== "once" && trigger.kind !== "repeat") return false;
  if (trigger.kind === "once") return state.lastRunAt !== undefined;
  return nextRunAt(trigger, scheduleFrom(task, state)) === undefined;
}
