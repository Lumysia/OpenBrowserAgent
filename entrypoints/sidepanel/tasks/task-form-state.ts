import type { TaskDraft } from "../../../src/shared/tasks/edit";
import { cutText } from "../../../src/shared/text-limit";
import {
  normalizeTrigger,
  watchableUrl,
} from "../../../src/shared/tasks/normalize";
import {
  SCHEDULE_KINDS,
  boundsOf,
  compileSchedule,
  scheduleSpecOf,
  type ScheduleBounds,
  type ScheduleKind,
  type ScheduleSpec,
} from "../../../src/shared/tasks/schedule-spec";
import {
  calendarDateText,
  endOfCalendarDate,
} from "../../../src/shared/tasks/clock";
import {
  EVENT_LIMITS,
  TASK_EVENTS,
  TASK_EVENT_KINDS,
  URL_FIELD,
  type TaskEventKind,
} from "../../../src/shared/tasks/events";
import {
  TASK_LIMITS,
  isKnownTrigger,
  type IntervalUnit,
  type KnownTrigger,
  type ScheduledTask,
} from "../../../src/shared/tasks/types";

export const FORM_KINDS = [...SCHEDULE_KINDS, "watch", "event"] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export const SCHEDULE_ENDS = ["never", "until", "count"] as const;
export type ScheduleEnd = (typeof SCHEDULE_ENDS)[number];

export type TaskForm = {
  title: string;
  prompt: string;
  kind: FormKind;
  at: string;
  every: string;
  unit: IntervalUnit;
  period: number;
  times: string[];
  days: string[];
  monthDays: string[];
  ends: ScheduleEnd;
  until: string;
  count: string;
  original?: KnownTrigger;
  scheduleEdited: boolean;
  endsModeEdited: boolean;
  untilEdited: boolean;
  countEdited: boolean;
  url: string;
  selector: string;
  everyMinutes: string;
  event: TaskEventKind;
  urlPattern: string;
  coalesceSeconds: string;
  maxRunsPerHour: string;
  agentId: string;
  deviceId: string;
  readOnly: boolean;
};

const pad = (value: number) => String(value).padStart(2, "0");

export function localDate(value: number) {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function localDateTime(value: number) {
  const date = new Date(value);
  return `${localDate(value)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const DEFAULT_RUN_COUNT = 5;
const DEFAULT_END_DAYS = 30;

function endsOf(spec: ScheduleSpec | undefined): ScheduleEnd {
  if (spec?.count !== undefined) return "count";
  return spec?.until !== undefined || spec?.untilDate !== undefined
    ? "until"
    : "never";
}

function nextHour(now: number) {
  const date = new Date(now);
  date.setHours(date.getHours() + 1, 0, 0, 0);
  return date.getTime();
}

export function formFor(
  task: ScheduledTask | undefined,
  draft: Partial<TaskDraft> | undefined,
  defaults: { agentId: string; deviceId: string; url?: string; now: number },
): TaskForm {
  const source = task ?? draft;
  const trigger = source?.trigger;
  const known = trigger && isKnownTrigger(trigger) ? trigger : undefined;
  const spec = known && scheduleSpecOf(known);
  return {
    title: source?.title ?? "",
    prompt: source?.prompt ?? "",
    kind:
      spec?.kind ??
      (known?.kind === "watch" || known?.kind === "event"
        ? known.kind
        : "daily"),
    at: localDateTime(spec?.at ?? nextHour(defaults.now)),
    every: String(spec?.every ?? 1),
    unit: spec?.unit ?? "hours",
    period: spec?.period ?? 1,
    times: spec?.times ?? ["09:00"],
    days: (spec?.days ?? [1]).map(String),
    monthDays: (spec?.monthDays ?? [1]).map(String),
    ends: endsOf(spec),
    until:
      spec?.untilDate ??
      localDate(spec?.until ?? defaults.now + DEFAULT_END_DAYS * 86_400_000),
    count: String(spec?.count ?? DEFAULT_RUN_COUNT),
    original: known,
    scheduleEdited: false,
    endsModeEdited: false,
    untilEdited: false,
    countEdited: false,
    url: trigger?.kind === "watch" ? trigger.url : (defaults.url ?? ""),
    selector: trigger?.kind === "watch" ? (trigger.selector ?? "") : "",
    everyMinutes: String(
      trigger?.kind === "watch"
        ? trigger.everyMinutes
        : TASK_LIMITS.defaultWatchMinutes,
    ),
    ...eventFields(known),
    agentId: source?.agentId || defaults.agentId,
    deviceId: source?.deviceId || defaults.deviceId,
    readOnly: source?.readOnly === true,
  };
}

export type FormError =
  | "invalidPrompt"
  | "invalidUrl"
  | "invalidAt"
  | "invalidUntil"
  | "invalidPattern";

export function isScheduleKind(kind: FormKind): kind is ScheduleKind {
  return kind !== "watch" && kind !== "event";
}

function eventFields(trigger: KnownTrigger | undefined) {
  const event = trigger?.kind === "event" ? trigger : undefined;
  return {
    event: event?.event ?? TASK_EVENT_KINDS[0],
    urlPattern: event?.urlPattern ?? "",
    coalesceSeconds: String(
      event?.coalesceSeconds ?? EVENT_LIMITS.defaultCoalesceSeconds,
    ),
    maxRunsPerHour: String(
      event?.maxRunsPerHour ?? EVENT_LIMITS.defaultMaxRunsPerHour,
    ),
  };
}

function endsEdited(form: TaskForm) {
  return form.endsModeEdited || form.untilEdited || form.countEdited;
}

function untilFromForm(form: TaskForm) {
  return form.endsModeEdited || form.untilEdited || !form.original;
}

function boundsFromForm(form: TaskForm): ScheduleBounds {
  const untilDate = calendarDateText(form.until);
  const until: ScheduleBounds = {
    until: undefined,
    untilDate: form.ends === "until" ? untilDate : undefined,
  };
  const count: ScheduleBounds = {
    count: form.ends === "count" ? Number(form.count) || 1 : undefined,
  };
  if (form.endsModeEdited || !form.original) return { ...until, ...count };
  return {
    ...boundsOf(scheduleSpecOf(form.original)),
    ...(form.untilEdited ? until : {}),
    ...(form.countEdited ? count : {}),
  };
}

function scheduleOf(form: TaskForm, now: number): ScheduleSpec {
  return {
    kind: form.kind as ScheduleKind,
    at: Date.parse(form.at),
    every: Number(form.every),
    unit: form.unit,
    period: form.period,
    times: form.times,
    days: form.days.map(Number),
    monthDays: form.monthDays.map(Number),
    ...boundsFromForm(form),
    start: now,
  };
}

function formTrigger(form: TaskForm, now: number) {
  if (form.kind === "event")
    return normalizeTrigger({
      kind: form.kind,
      event: form.event,
      urlPattern: form.urlPattern,
      coalesceSeconds: form.coalesceSeconds,
      maxRunsPerHour: form.maxRunsPerHour,
    });
  if (!isScheduleKind(form.kind))
    return normalizeTrigger({
      kind: form.kind,
      url: form.url,
      selector: form.selector,
      everyMinutes: form.everyMinutes,
    });
  if (form.original && !form.scheduleEdited && !endsEdited(form))
    return form.original;
  return compileSchedule(scheduleOf(form, now), now);
}

function untilAhead(value: string, now: number) {
  const date = calendarDateText(value);
  return !!date && endOfCalendarDate(date) > now;
}

export function draftFromForm(
  form: TaskForm,
): { draft: TaskDraft } | { error: FormError } {
  const prompt = form.prompt.trim();
  if (!prompt) return { error: "invalidPrompt" };
  if (form.kind === "watch" && !watchableUrl(form.url))
    return { error: "invalidUrl" };
  if (
    form.kind === "event" &&
    TASK_EVENTS[form.event].url === URL_FIELD.required &&
    !form.urlPattern.trim()
  )
    return { error: "invalidPattern" };
  if (form.kind === "once" && !Number.isFinite(Date.parse(form.at)))
    return { error: "invalidAt" };
  const now = Date.now();
  if (
    isScheduleKind(form.kind) &&
    form.kind !== "once" &&
    form.ends === "until" &&
    untilFromForm(form) &&
    !untilAhead(form.until, now)
  )
    return { error: "invalidUntil" };
  const trigger = formTrigger(form, now);
  if (!trigger || !isKnownTrigger(trigger))
    return {
      error:
        form.kind === "watch"
          ? "invalidUrl"
          : form.kind === "event"
            ? "invalidPattern"
            : "invalidAt",
    };
  return {
    draft: {
      title:
        form.title.trim() ||
        cutText(prompt.replace(/\s+/g, " "), {
          maxChars: 60,
          boundary: "word",
        }),
      prompt,
      agentId: form.agentId,
      trigger,
      deviceId: form.deviceId,
      readOnly: form.readOnly,
    },
  };
}
