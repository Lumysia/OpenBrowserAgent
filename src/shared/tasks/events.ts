import { getBrowserApi } from "../browser-api";
import { clampInt, finiteNumber, isRecord, trimmedString } from "../values";
import { parseUrlPattern, urlMatches } from "./url-pattern";

export const URL_FIELD = {
  required: "required",
  optional: "optional",
  none: "none",
} as const;
export type UrlField = (typeof URL_FIELD)[keyof typeof URL_FIELD];

type EventApi = (api: typeof chrome) => boolean;

export const TASK_EVENTS = {
  pageLoaded: {
    url: URL_FIELD.required,
    available: (api) => !!api.webNavigation?.onCompleted,
  },
  browserStarted: {
    url: URL_FIELD.none,
    available: (api) => !!api.runtime?.onStartup,
  },
  downloadFinished: {
    url: URL_FIELD.optional,
    available: (api) => !!api.downloads?.onChanged && !!api.downloads.search,
  },
} as const satisfies Record<string, { url: UrlField; available: EventApi }>;

export type TaskEventKind = keyof typeof TASK_EVENTS;
export const TASK_EVENT_KINDS = Object.keys(TASK_EVENTS) as TaskEventKind[];

export function eventAvailable(
  kind: TaskEventKind,
  api: typeof chrome = getBrowserApi(),
) {
  return TASK_EVENTS[kind].available(api);
}

export function isTaskEventKind(value: unknown): value is TaskEventKind {
  return typeof value === "string" && Object.hasOwn(TASK_EVENTS, value);
}

export const EVENT_LIMITS = {
  defaultCoalesceSeconds: 30,
  maxCoalesceSeconds: 3_600,
  defaultMaxRunsPerHour: 6,
  maxRunsPerHour: 60,
  keptEvents: 5,
  patternChars: 500,
  textChars: 500,
  urlChars: 4_000,
} as const;

const HOUR_MS = 3_600_000;

export type EventTrigger = {
  kind: "event";
  event: TaskEventKind;
  urlPattern?: string;
  coalesceSeconds: number;
  maxRunsPerHour: number;
};

export type TaskEvent = {
  kind: TaskEventKind;
  at: number;
  url?: string;
  tabId?: number;
  documentId?: string;
  generation?: number;
  title?: string;
  file?: string;
  mime?: string;
  bytes?: number;
};

export type PendingEvents = {
  since: number;
  count: number;
  recent: TaskEvent[];
  held?: true;
};

export function normalizeEventTrigger(
  value: Record<string, unknown>,
): EventTrigger | undefined {
  if (!isTaskEventKind(value.event)) return undefined;
  const event = value.event;
  const field = TASK_EVENTS[event].url;
  const urlPattern = trimmedString(value.urlPattern).slice(
    0,
    EVENT_LIMITS.patternChars,
  );
  if (field === URL_FIELD.required && !urlPattern) return undefined;
  if (urlPattern && field !== URL_FIELD.none && !parseUrlPattern(urlPattern))
    return undefined;
  return {
    kind: "event",
    event,
    ...(urlPattern && field !== URL_FIELD.none ? { urlPattern } : {}),
    coalesceSeconds: clampInt(value.coalesceSeconds, {
      fallback: EVENT_LIMITS.defaultCoalesceSeconds,
      min: 0,
      max: EVENT_LIMITS.maxCoalesceSeconds,
    }),
    maxRunsPerHour: clampInt(value.maxRunsPerHour, {
      fallback: EVENT_LIMITS.defaultMaxRunsPerHour,
      min: 0,
      max: EVENT_LIMITS.maxRunsPerHour,
    }),
  };
}

export function eventMatches(trigger: EventTrigger, event: TaskEvent) {
  if (trigger.event !== event.kind) return false;
  if (!trigger.urlPattern) return true;
  return !!event.url && urlMatches(trigger.urlPattern, event.url);
}

export function withEvent(
  pending: PendingEvents | undefined,
  event: TaskEvent,
): PendingEvents {
  return {
    since: pending && !pending.held ? pending.since : event.at,
    count: (pending?.count ?? 0) + 1,
    recent: [...(pending?.recent ?? []), event].slice(-EVENT_LIMITS.keptEvents),
  };
}

export function recentEventRuns(runs: number[] | undefined, now: number) {
  return (runs ?? []).filter((at) => at > now - HOUR_MS).sort((a, b) => a - b);
}

export function eventRunAt(
  trigger: EventTrigger,
  pending: PendingEvents | undefined,
  runs: number[] | undefined,
  now: number,
) {
  if (!pending) return undefined;
  const at = Math.max(pending.since + trigger.coalesceSeconds * 1000, now);
  const recent = recentEventRuns(runs, at);
  if (!trigger.maxRunsPerHour || recent.length < trigger.maxRunsPerHour)
    return at;
  return recent[recent.length - trigger.maxRunsPerHour] + HOUR_MS;
}

export function mergeEvents(
  older: PendingEvents | undefined,
  newer: PendingEvents | undefined,
): PendingEvents | undefined {
  if (!older || !newer) return older ?? newer;
  return {
    since: Math.min(older.since, newer.since),
    count: older.count + newer.count,
    recent: [...older.recent, ...newer.recent].slice(-EVENT_LIMITS.keptEvents),
  };
}

function normalizeEvent(value: unknown): TaskEvent[] {
  if (!isRecord(value) || !isTaskEventKind(value.kind)) return [];
  const text = (field: unknown) =>
    trimmedString(field).slice(0, EVENT_LIMITS.textChars) || undefined;
  const tabId = finiteNumber(value.tabId);
  const generation = finiteNumber(value.generation);
  const url =
    trimmedString(value.url).slice(0, EVENT_LIMITS.urlChars) || undefined;
  const bytes = finiteNumber(value.bytes);
  return [
    {
      kind: value.kind,
      at: finiteNumber(value.at, 0),
      ...(url ? { url } : {}),
      ...(tabId !== undefined ? { tabId } : {}),
      ...(text(value.documentId) ? { documentId: text(value.documentId) } : {}),
      ...(generation !== undefined ? { generation } : {}),
      ...(text(value.title) ? { title: text(value.title) } : {}),
      ...(text(value.file) ? { file: text(value.file) } : {}),
      ...(text(value.mime) ? { mime: text(value.mime) } : {}),
      ...(bytes !== undefined ? { bytes } : {}),
    },
  ];
}

export function normalizePendingEvents(
  value: unknown,
): PendingEvents | undefined {
  if (!isRecord(value) || !Array.isArray(value.recent)) return undefined;
  const recent = value.recent
    .flatMap(normalizeEvent)
    .slice(-EVENT_LIMITS.keptEvents);
  if (!recent.length) return undefined;
  return {
    since: finiteNumber(value.since, recent[0].at),
    count: clampInt(value.count, { fallback: recent.length, min: 1 }),
    recent,
    ...(value.held === true ? { held: true as const } : {}),
  };
}

export function normalizeEventRuns(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const runs = value
    .map((at) => finiteNumber(at))
    .filter((at): at is number => at !== undefined)
    .slice(-EVENT_LIMITS.maxRunsPerHour);
  return runs.length ? runs : undefined;
}
