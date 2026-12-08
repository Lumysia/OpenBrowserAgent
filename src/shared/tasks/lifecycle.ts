import { taskApproved } from "./approval";
import { eventAvailable, eventRunAt, mergeEvents } from "./events";
import { isRecurring, nextRunAt, scheduleFrom } from "./schedule";
import {
  TASK_LIMITS,
  TASK_PAUSE,
  TASK_RESULT,
  UNKNOWN_TRIGGER,
  isVerdict,
  type EarlierRun,
  type ScheduledTask,
  type TaskResult,
  type TaskState,
  type TaskStates,
  type WatchBaseline,
} from "./types";
import type { ReplyFailure } from "../reply-failure";

const MAX_ATTEMPTS = 2;
const ONCE_RETRY_MS = 5 * 60_000;

export type RunContext = {
  deviceId: string;
  allPaused: boolean;
};

export function idleReason(
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
) {
  if (task.trigger.kind === UNKNOWN_TRIGGER) return "unsupported" as const;
  if (!task.deviceId || task.deviceId !== context.deviceId)
    return "otherDevice" as const;
  if (task.trigger.kind === "event" && !eventAvailable(task.trigger.event))
    return "unavailable" as const;
  if (!taskApproved(task, state)) return "needsOk" as const;
  if (!task.enabled) return "disabled" as const;
  if (state.pausedBy) return state.pausedBy;
  if (context.allPaused) return "allPaused" as const;
  return undefined;
}

export function plannedRunAt(
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
) {
  if (idleReason(task, state, context)) return undefined;
  if (state.nextRunAt !== undefined) return state.nextRunAt;
  return nextRunAt(task.trigger, scheduleFrom(task, state));
}

export function runnableAt(
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
  now = Date.now(),
) {
  if (idleReason(task, state, context)) return undefined;
  if (task.trigger.kind !== "event") return plannedRunAt(task, state, context);
  return eventWake(task, state, state.events, now);
}

export type RunEnd = {
  result: TaskResult;
  failed: boolean;
  baseline?: WatchBaseline;
  answer?: string;
  skipped?: boolean;
  stale?: boolean;
  outage?: ReplyFailure;
  reached?: string;
};

function rememberRun(
  earlier: EarlierRun[] | undefined,
  end: RunEnd,
  now: number,
): EarlierRun[] | undefined {
  const answer = end.answer?.trim();
  if (end.failed || !answer) return earlier;
  return [
    {
      at: now,
      status: end.result.status,
      answer: answer.slice(0, TASK_LIMITS.earlierRunChars),
    },
    ...(earlier ?? []),
  ].slice(0, TASK_LIMITS.earlierRuns);
}

export type Notice =
  "result" | "met" | "needsUser" | "paused" | "needsOk" | "modelOutage";

const outageSource = (failure: ReplyFailure) => failure.providerId ?? "";

export function endOutage(states: TaskStates, providerId: string | undefined) {
  if (providerId === undefined) return states;
  return Object.fromEntries(
    Object.entries(states).map(([id, state]) => [
      id,
      state.modelOutage &&
      outageSource(state.modelOutage.failure) === providerId
        ? { ...state, modelOutage: undefined }
        : state,
    ]),
  );
}

export function outageKnown(
  states: TaskStates,
  taskId: string,
  failure: ReplyFailure,
) {
  return Object.entries(states).some(
    ([id, state]) =>
      id !== taskId &&
      state.modelOutage &&
      outageSource(state.modelOutage.failure) === outageSource(failure),
  );
}

function eventsAfterRun(state: TaskState, end: RunEnd) {
  const kept = end.skipped && !end.stale ? state.running?.events : undefined;
  if (!kept) return state.events;
  if (!state.events) return { ...kept, held: true as const };
  return { ...mergeEvents(kept, state.events)!, since: state.events.since };
}

function eventWake(
  task: ScheduledTask,
  state: TaskState,
  events: TaskState["events"],
  now: number,
) {
  if (task.trigger.kind !== "event" || !events || events.held) return undefined;
  return eventRunAt(task.trigger, events, state.eventRuns, now);
}

export function afterRun(
  task: ScheduledTask,
  state: TaskState,
  end: RunEnd,
  now: number,
): { state: TaskState; notice: Notice | null } {
  const events = eventsAfterRun(state, end);
  const sameOutage =
    !!end.outage &&
    !!state.modelOutage &&
    outageSource(state.modelOutage.failure) === outageSource(end.outage);
  if (end.skipped)
    return {
      notice: end.outage && !sameOutage ? "modelOutage" : null,
      state: {
        ...state,
        running: undefined,
        retrying: undefined,
        modelOutage: end.outage
          ? {
              failure: end.outage,
              at: sameOutage ? (state.modelOutage?.at ?? now) : now,
              chatId: end.result.chatId,
            }
          : state.modelOutage,
        ...(task.trigger.kind === "repeat" ? { scheduleCursor: now } : {}),
        events,
        nextRunAt:
          task.trigger.kind === "event"
            ? eventWake(task, state, events, now)
            : task.trigger.kind === "once"
              ? now + ONCE_RETRY_MS
              : nextRunAt(task.trigger, { from: now, ran: true }),
      },
    };
  const failures = end.failed ? state.failures + 1 : 0;
  const pausedBy =
    failures >= TASK_LIMITS.failuresToPause
      ? TASK_PAUSE.failures
      : end.result.status === TASK_RESULT.needsUser && isRecurring(task.trigger)
        ? TASK_PAUSE.needsUser
        : undefined;
  const ran = { from: now, ran: true };
  const nextRunAtValue = pausedBy
    ? undefined
    : task.trigger.kind === "event"
      ? eventWake(task, state, events, now)
      : end.failed && task.trigger.kind === "once"
        ? now + ONCE_RETRY_MS * failures
        : nextRunAt(task.trigger, ran);
  const { status } = end.result;
  const verdict = !end.failed && isVerdict(status);
  const notice: Notice | null =
    pausedBy === TASK_PAUSE.failures
      ? "paused"
      : status === TASK_RESULT.reported
        ? "result"
        : status === TASK_RESULT.met && !state.conditionMet
          ? "met"
          : status === TASK_RESULT.needsUser
            ? "needsUser"
            : null;
  return {
    notice,
    state: {
      ...state,
      running: undefined,
      retrying: undefined,
      lastRunAt: now,
      nextRunAt: nextRunAtValue,
      lastResult:
        end.result.status === TASK_RESULT.unchanged && state.lastResult
          ? state.lastResult
          : end.result,
      unseen: notice ? true : state.unseen,
      failures,
      pausedBy,
      baseline: verdict ? (end.baseline ?? state.baseline) : state.baseline,
      earlierRuns: rememberRun(state.earlierRuns, end, now),
      modelOutage: undefined,
      events,
      conditionMet:
        status === TASK_RESULT.met
          ? true
          : status === TASK_RESULT.notMet
            ? false
            : state.conditionMet,
    },
  };
}

export function recoverInterrupted(
  task: ScheduledTask,
  state: TaskState,
  now: number,
): { state: TaskState; retry: boolean; notice: Notice | null } {
  const running = state.running;
  if (!running) return { state, retry: false, notice: null };
  if (running.attempt < MAX_ATTEMPTS)
    return {
      state: {
        ...state,
        running: undefined,
        events: mergeEvents(running.events, state.events),
        nextRunAt: now,
        retrying: true,
      },
      retry: true,
      notice: null,
    };
  const end = afterRun(
    task,
    state,
    {
      failed: true,
      result: {
        status: TASK_RESULT.failed,
        at: now,
        chatId: running.chatId,
      },
    },
    now,
  );
  return { ...end, retry: false };
}

export function nextAttempt(state: TaskState) {
  return state.retrying ? MAX_ATTEMPTS : 1;
}
