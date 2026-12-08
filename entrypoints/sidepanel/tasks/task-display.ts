import { formatDateTime } from "../../../src/shared/format";
import {
  formatCount,
  languageOf,
  type Messages,
} from "../../../src/shared/i18n";
import {
  devicePlace,
  type DevicePlace,
} from "../../../src/shared/tasks/devices";
import {
  idleReason,
  type RunContext,
} from "../../../src/shared/tasks/lifecycle";
import { endOfLocalDay } from "../../../src/shared/tasks/clock";
import type { EventTrigger } from "../../../src/shared/tasks/events";
import { scheduleEnded } from "../../../src/shared/tasks/schedule";
import { repeatEndsAt } from "../../../src/shared/tasks/repeat";
import {
  LAST_DAY_OF_MONTH,
  TASK_PAUSE,
  type RepeatTrigger,
  type ScheduledTask,
  type TaskDevice,
  type TaskState,
  type TaskTrigger,
} from "../../../src/shared/tasks/types";

const WEEK_REFERENCE_SUNDAY = Date.UTC(2023, 0, 1);

export function weekdayName(language: string, day: number) {
  return new Intl.DateTimeFormat(language, {
    weekday: "short",
    timeZone: "UTC",
  }).format(WEEK_REFERENCE_SUNDAY + day * 86_400_000);
}

function clockText(language: string, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return formatDateTime(language, new Date(2000, 0, 1, hours, minutes), {
    timeStyle: "short",
  });
}

function pageText(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.host + (parsed.pathname === "/" ? "" : parsed.pathname);
  } catch {
    return url;
  }
}

function listText(language: string, items: string[]) {
  return new Intl.ListFormat(language, { style: "narrow" }).format(items);
}

function timesText(language: string, times: string[] = []) {
  return listText(
    language,
    times.map((time) => clockText(language, time)),
  );
}

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORTEST_DAY_RANGE = 3;

function weekdayRuns(days: number[]) {
  const runs: number[][] = [];
  let previous = -2;
  WEEK_ORDER.forEach((day, position) => {
    if (!days.includes(day)) return;
    if (position === previous + 1) runs[runs.length - 1].push(day);
    else runs.push([day]);
    previous = position;
  });
  return runs;
}

function weekdaysText(t: Messages, days: number[] = []) {
  const language = languageOf(t);
  return listText(
    language,
    weekdayRuns(days).flatMap((run) =>
      run.length >= SHORTEST_DAY_RANGE
        ? [
            t.tasks.schedule.dayRange
              .replace("{from}", weekdayName(language, run[0]))
              .replace("{to}", weekdayName(language, run[run.length - 1])),
          ]
        : run.map((day) => weekdayName(language, day)),
    ),
  );
}

function monthDaysText(t: Messages, days: number[] = []) {
  const s = t.tasks.schedule;
  return listText(
    languageOf(t),
    days.map((day) =>
      day === LAST_DAY_OF_MONTH
        ? s.lastDay
        : s.monthDay.replace("{day}", String(day)),
    ),
  );
}

function repeatRule(t: Messages, trigger: RepeatTrigger) {
  const language = languageOf(t);
  const s = t.tasks.schedule;
  const time = timesText(language, trigger.times);
  const amount = formatCount(
    t.tasks.units[trigger.frequency],
    trigger.interval,
  );
  switch (trigger.frequency) {
    case "minutes":
    case "hours":
      return s.every.replace("{amount}", amount);
    case "days":
      return (trigger.interval === 1 ? s.daily : s.everyAt)
        .replace("{amount}", amount)
        .replace("{time}", time);
    case "weeks":
      return (trigger.interval === 1 ? s.weekly : s.everyOn)
        .replace("{amount}", amount)
        .replace("{days}", weekdaysText(t, trigger.weekdays))
        .replace("{time}", time);
    case "months":
      return (trigger.interval === 1 ? s.monthly : s.everyOn)
        .replace("{amount}", amount)
        .replace("{days}", monthDaysText(t, trigger.monthDays))
        .replace("{time}", time);
  }
}

function repeatEnd(t: Messages, trigger: RepeatTrigger) {
  const language = languageOf(t);
  const endsAt = repeatEndsAt(trigger);
  const s = t.tasks.schedule;
  const ends = [
    ...(endsAt !== undefined
      ? [
          s.until.replace(
            "{date}",
            formatDateTime(
              language,
              endsAt,
              endsAt === endOfLocalDay(endsAt)
                ? { dateStyle: "medium" }
                : undefined,
            ),
          ),
        ]
      : []),
    ...(trigger.count !== undefined
      ? [formatCount(s.count, trigger.count)]
      : []),
  ];
  return ends.reduce(
    (text, end) => s.withEnd.replace("{schedule}", text).replace("{end}", end),
    repeatRule(t, trigger),
  );
}

export function scheduleText(t: Messages, trigger: TaskTrigger) {
  const language = languageOf(t);
  const s = t.tasks.schedule;
  switch (trigger.kind) {
    case "once":
      return s.once.replace("{time}", formatDateTime(language, trigger.at));
    case "interval":
      return s.every.replace(
        "{amount}",
        formatCount(t.tasks.units[trigger.unit], trigger.every),
      );
    case "daily":
      return s.daily.replace("{time}", clockText(language, trigger.time));
    case "weekly":
      return s.weekly
        .replace("{days}", weekdaysText(t, trigger.days))
        .replace("{time}", clockText(language, trigger.time));
    case "repeat":
      return repeatEnd(t, trigger);
    case "watch":
      return formatCount(s.watch, trigger.everyMinutes, {
        page: pageText(trigger.url),
      });
    case "event":
      return eventText(t, trigger);
    case "unknown":
      return s.unknown;
  }
}

function eventText(t: Messages, trigger: EventTrigger) {
  const s = t.tasks.schedule;
  if (trigger.event === "browserStarted") return s.browserStarted;
  const pattern = trigger.urlPattern ?? "";
  if (trigger.event === "pageLoaded")
    return s.pageLoaded.replace("{pattern}", pattern);
  return pattern
    ? s.downloadFinishedFrom.replace("{pattern}", pattern)
    : s.downloadFinished;
}

export type TaskStatus = {
  label: string;
  tone: "running" | "attention" | "paused" | "idle";
};

export function placeStatus(t: Messages, place: DevicePlace): TaskStatus {
  const s = t.tasks.status;
  switch (place.kind) {
    case "here":
      return { label: s.thisDevice, tone: "idle" };
    case "online":
      return {
        label: s.otherDevice.replace("{device}", place.name),
        tone: "idle",
      };
    case "offline":
      return {
        label: formatCount(s.deviceOffline, place.days, {
          device: place.name,
        }),
        tone: "attention",
      };
  }
}

export function taskStatus(
  t: Messages,
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
  devices: TaskDevice[],
  now = Date.now(),
): TaskStatus | undefined {
  const s = t.tasks.status;
  if (state.running) return { label: s.running, tone: "running" };
  const reason = idleReason(task, state, context);
  if (reason === "unsupported")
    return { label: s.unsupported, tone: "attention" };
  if (reason === "unavailable")
    return { label: s.unavailableHere, tone: "attention" };
  if (reason === "needsOk") return { label: s.needsOk, tone: "attention" };
  if (reason === TASK_PAUSE.needsUser)
    return { label: s.needsUser, tone: "attention" };
  if (reason === TASK_PAUSE.failures)
    return { label: s.pausedFailures, tone: "attention" };
  if (reason === "disabled") return { label: s.paused, tone: "paused" };
  if (reason === "allPaused") return { label: s.allPaused, tone: "paused" };
  if (reason === "otherDevice")
    return placeStatus(
      t,
      devicePlace(task.deviceId, devices, context.deviceId, now),
    );
  if (scheduleEnded(task, state)) return { label: s.done, tone: "idle" };
  if (state.modelOutage) return { label: s.modelOutage, tone: "attention" };
  return undefined;
}

export function pausedByScheduler(state: TaskState) {
  return !!state.pausedBy;
}
