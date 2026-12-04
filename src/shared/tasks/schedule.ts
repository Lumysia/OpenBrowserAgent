import type { TaskTrigger } from "./types";

export const MINUTE_MS = 60_000;
const UNIT_MS = { minutes: MINUTE_MS, hours: 60 * MINUTE_MS } as const;
const WEEK_SEARCH_DAYS = 8;

export function parseClockTime(time: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? { hours, minutes } : undefined;
}

function atClock(day: Date, time: string) {
  const clock = parseClockTime(time) ?? { hours: 9, minutes: 0 };
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    clock.hours,
    clock.minutes,
  );
}

function nextClockTime(after: number, time: string, days?: number[]) {
  const start = new Date(after);
  for (let offset = 0; offset < WEEK_SEARCH_DAYS; offset++) {
    const day = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + offset,
    );
    if (days?.length && !days.includes(day.getDay())) continue;
    const candidate = atClock(day, time).getTime();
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
    case "watch":
      return ran ? from + trigger.everyMinutes * MINUTE_MS : from;
    case "unknown":
      return undefined;
  }
}

export function isRecurring(trigger: TaskTrigger) {
  return trigger.kind !== "once";
}
