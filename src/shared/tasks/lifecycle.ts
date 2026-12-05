import { taskApproved } from "./approval";
import { isRecurring, nextRunAt } from "./schedule";
import {
  TASK_LIMITS,
  TASK_PAUSE,
  TASK_RESULT,
  UNKNOWN_TRIGGER,
  isVerdict,
  type ScheduledTask,
  type TaskResult,
  type TaskState,
  type WatchBaseline,
} from "./types";

const MAX_ATTEMPTS = 2;
const ONCE_RETRY_MS = 5 * 60_000;

export type RunContext = {
  deviceId: string;
  allPaused: boolean;
  agentsAwaitingOk?: string[];
};

export function agentOkNeeded(task: ScheduledTask, context: RunContext) {
  return !task.readOnly && !!context.agentsAwaitingOk?.includes(task.agentId);
}

export function okNeeded(
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
) {
  if (!taskApproved(task, state)) return "task" as const;
  if (agentOkNeeded(task, context)) return "agent" as const;
  return undefined;
}

export function idleReason(
  task: ScheduledTask,
  state: TaskState,
  context: RunContext,
) {
  if (task.trigger.kind === UNKNOWN_TRIGGER) return "unsupported" as const;
  if (!task.deviceId || task.deviceId !== context.deviceId)
    return "otherDevice" as const;
  if (!task.enabled) return "disabled" as const;
  if (okNeeded(task, state, context)) return "needsOk" as const;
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
  return nextRunAt(task.trigger, {
    from: state.lastRunAt ?? task.updatedAt,
    ran: state.lastRunAt !== undefined,
  });
}

export type RunEnd = {
  result: TaskResult;
  failed: boolean;
  baseline?: WatchBaseline;
  skipped?: boolean;
};

export type Notice = "result" | "met" | "needsUser" | "paused" | "needsOk";

export function afterRun(
  task: ScheduledTask,
  state: TaskState,
  end: RunEnd,
  now: number,
): { state: TaskState; notice: Notice | null } {
  if (end.skipped)
    return {
      notice: null,
      state: {
        ...state,
        running: undefined,
        retrying: undefined,
        nextRunAt:
          task.trigger.kind === "once"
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
      state: { ...state, running: undefined, nextRunAt: now, retrying: true },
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
