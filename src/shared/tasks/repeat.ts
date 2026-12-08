import {
  MINUTE_MS,
  atClock,
  daysBetween,
  endOfCalendarDate,
  localDay,
} from "./clock";
import { LAST_DAY_OF_MONTH, type RepeatTrigger } from "./types";

const STEP_MS = { minutes: MINUTE_MS, hours: 60 * MINUTE_MS } as const;
const PERIODS_SCANNED = 5_000;

function periodDay(trigger: RepeatTrigger, index: number) {
  const start = localDay(trigger.start);
  switch (trigger.frequency) {
    case "weeks":
      return localDay(
        start.getTime(),
        index * trigger.interval * 7 - start.getDay(),
      );
    case "months":
      return new Date(
        start.getFullYear(),
        start.getMonth() + index * trigger.interval,
        1,
      );
    default:
      return localDay(start.getTime(), index * trigger.interval);
  }
}

function periodIndexAt(trigger: RepeatTrigger, at: number) {
  const start = localDay(trigger.start);
  const day = localDay(at);
  switch (trigger.frequency) {
    case "weeks":
      return Math.floor(
        (daysBetween(start, day) + start.getDay()) / 7 / trigger.interval,
      );
    case "months":
      return Math.floor(
        ((day.getFullYear() - start.getFullYear()) * 12 +
          day.getMonth() -
          start.getMonth()) /
          trigger.interval,
      );
    default:
      return Math.floor(daysBetween(start, day) / trigger.interval);
  }
}

function daysInPeriod(trigger: RepeatTrigger, first: Date) {
  switch (trigger.frequency) {
    case "weeks":
      return (trigger.weekdays ?? []).map((weekday) =>
        localDay(first.getTime(), weekday),
      );
    case "months": {
      const length = new Date(
        first.getFullYear(),
        first.getMonth() + 1,
        0,
      ).getDate();
      const dates = (trigger.monthDays ?? []).map((day) =>
        day === LAST_DAY_OF_MONTH ? length : day,
      );
      return [...new Set(dates)]
        .filter((date) => date <= length)
        .sort((a, b) => a - b)
        .map((date) => new Date(first.getFullYear(), first.getMonth(), date));
    }
    default:
      return [first];
  }
}

function occurrencesIn(trigger: RepeatTrigger, index: number) {
  const times = trigger.times ?? [];
  const instants = daysInPeriod(trigger, periodDay(trigger, index)).flatMap(
    (day) => times.map((time) => atClock(day, time)),
  );
  return [...new Set(instants)].sort((a, b) => a - b);
}

export function repeatEndsAt(trigger: RepeatTrigger) {
  const ends = [
    trigger.until,
    trigger.untilDate && endOfCalendarDate(trigger.untilDate),
  ].filter((at): at is number => typeof at === "number");
  return ends.length ? Math.min(...ends) : undefined;
}

function nextStepAt(trigger: RepeatTrigger, step: number, from: number) {
  const index =
    from < trigger.start ? 1 : Math.floor((from - trigger.start) / step) + 1;
  if (trigger.count !== undefined && index > trigger.count) return undefined;
  const at = trigger.start + index * step;
  const endsAt = repeatEndsAt(trigger);
  return endsAt !== undefined && at > endsAt ? undefined : at;
}

export function nextRepeatAt(trigger: RepeatTrigger, from: number) {
  if (trigger.frequency === "minutes" || trigger.frequency === "hours")
    return nextStepAt(
      trigger,
      trigger.interval * STEP_MS[trigger.frequency],
      from,
    );
  const limit = trigger.count;
  const first =
    limit !== undefined
      ? 0
      : Math.max(0, periodIndexAt(trigger, Math.max(from, trigger.start)) - 1);
  const endsAt = repeatEndsAt(trigger);
  let counted = 0;
  for (let index = first; index < first + PERIODS_SCANNED; index++) {
    for (const at of occurrencesIn(trigger, index)) {
      if (at <= trigger.start) continue;
      if (endsAt !== undefined && at > endsAt) return undefined;
      counted++;
      if (limit !== undefined && counted > limit) return undefined;
      if (at > from) return at;
    }
  }
  return undefined;
}
