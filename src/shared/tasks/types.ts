import type { ReplyFailure } from "../reply-failure";
import type { EventTrigger, PendingEvents } from "./events";

export const TASK_LIMITS = {
  minWatchMinutes: 1,
  defaultWatchMinutes: 5,
  maxIntervalCount: 999,
  titleChars: 120,
  promptChars: 4_000,
  failuresToPause: 3,
  baselineChars: 20_000,
  baselineLines: 50_000,
  changeChars: 8_000,
  changeContextLines: 3,
  summaryChars: 280,
  earlierRuns: 3,
  earlierRunChars: 2_000,
  maxTimesPerDay: 24,
  maxRepeatCount: 1_000,
} as const;

export const INTERVAL_UNITS = ["minutes", "hours", "days"] as const;
export type IntervalUnit = (typeof INTERVAL_UNITS)[number];

export const REPEAT_FREQUENCIES = [
  "minutes",
  "hours",
  "days",
  "weeks",
  "months",
] as const;
export type RepeatFrequency = (typeof REPEAT_FREQUENCIES)[number];

export const LAST_DAY_OF_MONTH = -1;

export const TRIGGER_KINDS = [
  "once",
  "interval",
  "daily",
  "weekly",
  "repeat",
  "watch",
  "event",
] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

export const TRIGGER_FIELDS = [
  "kind",
  "at",
  "every",
  "unit",
  "time",
  "days",
  "url",
  "selector",
  "everyMinutes",
  "frequency",
  "interval",
  "times",
  "weekdays",
  "monthDays",
  "start",
  "until",
  "untilDate",
  "count",
  "event",
  "urlPattern",
  "coalesceSeconds",
  "maxRunsPerHour",
] as const;

export const UNKNOWN_TRIGGER = "unknown";
export type UnknownTrigger = {
  kind: typeof UNKNOWN_TRIGGER;
  storedKind: string;
};

export type KnownTrigger =
  | { kind: "once"; at: number }
  | { kind: "interval"; every: number; unit: IntervalUnit }
  | { kind: "daily"; time: string }
  | { kind: "weekly"; time: string; days: number[] }
  | RepeatTrigger
  | { kind: "watch"; url: string; selector?: string; everyMinutes: number }
  | EventTrigger;

export type RepeatTrigger = {
  kind: "repeat";
  frequency: RepeatFrequency;
  interval: number;
  times?: string[];
  weekdays?: number[];
  monthDays?: number[];
  start: number;
  until?: number;
  untilDate?: string;
  count?: number;
};

export type TaskTrigger = KnownTrigger | UnknownTrigger;

export function isKnownTrigger(trigger: TaskTrigger): trigger is KnownTrigger {
  return trigger.kind !== UNKNOWN_TRIGGER;
}

export type ScheduledTask = {
  id: string;
  title: string;
  prompt: string;
  agentId: string;
  trigger: TaskTrigger;
  deviceId: string;
  enabled: boolean;
  readOnly?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type TaskDevice = { id: string; name: string; seenAt: number };

export const TASK_RESULT = {
  reported: "reported",
  nothing: "nothing",
  met: "met",
  notMet: "notMet",
  unchanged: "unchanged",
  answered: "answered",
  needsUser: "needsUser",
  failed: "failed",
} as const;
export type TaskResultStatus = (typeof TASK_RESULT)[keyof typeof TASK_RESULT];

export type TaskResult = {
  status: TaskResultStatus;
  at: number;
  chatId?: string;
  summary?: string;
};

export type EarlierRun = {
  at: number;
  status: TaskResultStatus;
  answer: string;
};

export const TASK_PAUSE = {
  failures: "failures",
  needsUser: "needsUser",
} as const;
export type TaskPause = (typeof TASK_PAUSE)[keyof typeof TASK_PAUSE];

export type WatchBaseline = {
  hash: string;
  text: string;
  tail?: string;
  lines?: string;
  at: number;
};

export type ModelOutage = {
  failure: ReplyFailure;
  at: number;
  chatId?: string;
};

export type TaskApproval = {
  prompt: string;
  trigger: TaskTrigger;
  agentId: string;
  enabled: boolean;
  readOnly?: boolean;
  at: number;
};

export type TaskState = {
  nextRunAt?: number;
  lastRunAt?: number;
  scheduleCursor?: number;
  running?: {
    chatId?: string;
    startedAt: number;
    attempt: number;
    events?: PendingEvents;
  };
  retrying?: boolean;
  lastResult?: TaskResult;
  unseen?: boolean;
  failures: number;
  pausedBy?: TaskPause;
  baseline?: WatchBaseline;
  earlierRuns?: EarlierRun[];
  conditionMet?: boolean;
  modelOutage?: ModelOutage;
  events?: PendingEvents;
  eventRuns?: number[];
  approved?: TaskApproval;
  okNotified?: string;
  tabId?: number;
};

export type TaskStates = Record<string, TaskState>;

export function isVerdict(status: TaskResultStatus) {
  return (
    status === TASK_RESULT.reported ||
    status === TASK_RESULT.nothing ||
    status === TASK_RESULT.met ||
    status === TASK_RESULT.notMet ||
    status === TASK_RESULT.unchanged
  );
}

export function isNotableResult(status: TaskResultStatus | undefined) {
  return (
    status === TASK_RESULT.reported ||
    status === TASK_RESULT.met ||
    status === TASK_RESULT.needsUser
  );
}
