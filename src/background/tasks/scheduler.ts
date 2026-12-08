import { getBrowserApi } from "../../shared/browser-api";
import { deleteChats } from "../../shared/chat-storage";
import { storage } from "../../shared/storage";
import { dropTaskStates, updateTaskState } from "../../shared/tasks/edit";
import {
  afterRun,
  idleReason,
  endOutage,
  nextAttempt,
  outageKnown,
  runnableAt,
  recoverInterrupted,
  type Notice,
  type RunContext,
  type RunEnd,
} from "../../shared/tasks/lifecycle";
import { recentEventRuns, type PendingEvents } from "../../shared/tasks/events";
import { sameDefinition, taskApproved } from "../../shared/tasks/approval";
import { taskState } from "../../shared/tasks/normalize";
import { loadRunContext } from "../../shared/tasks/run-context";
import {
  TASK_PAUSE,
  TASK_RESULT,
  type ScheduledTask,
  type TaskState,
} from "../../shared/tasks/types";
import { errorMessage } from "../../shared/error-message";
import { respondWith } from "../../shared/runtime-messages";
import {
  isTaskMessage,
  TASK_MESSAGE,
  type TaskMessage,
} from "../../shared/tasks/messages";
import { ensureTaskDevice } from "./device";
import {
  notifyTask,
  setupTaskNotificationClicks,
  updateTaskBadge,
} from "./notify";
import { approvalsOf, goneStates, noticeTasksAwaitingOk } from "./approvals";
import { listenTaskEvents, recordTaskEvent } from "./event-triggers";
import { taskRunner } from "./runner";
import { closeAgentTabs } from "../agent-tabs";
import { closeTaskTab } from "./watch-page";

export const TASK_ALARM_PREFIX = "task:";

const alarmName = (taskId: string) => `${TASK_ALARM_PREFIX}${taskId}`;

const active = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();

async function findTask(taskId: string) {
  return (await storage.tasks.get()).find((task) => task.id === taskId);
}

export async function armTasks() {
  const api = getBrowserApi();
  if (!api.alarms) return;
  const [tasks, states, context] = await Promise.all([
    storage.tasks.get(),
    storage.taskStates.get(),
    loadRunContext(),
  ]);
  await dropTaskStates(goneStates(tasks, states, (id) => active.has(id)));
  await noticeTasksAwaitingOk(tasks, states, context);
  const planned = new Map<string, number>();
  for (const task of tasks) {
    const at = runnableAt(task, taskState(states, task.id), context);
    if (at !== undefined) planned.set(task.id, at);
  }
  const changed = [...planned].filter(
    ([taskId, at]) => taskState(states, taskId).nextRunAt !== at,
  );
  if (changed.length)
    await storage.taskStates.update((current) => {
      const next = { ...current };
      for (const [taskId, at] of changed)
        next[taskId] = { ...taskState(current, taskId), nextRunAt: at };
      return next;
    });
  const now = Date.now();
  const due = [...planned]
    .filter(([, at]) => at <= now)
    .map(([taskId]) => taskId);
  const alarms = await api.alarms.getAll();
  await Promise.all(
    alarms
      .filter((alarm) => {
        const taskId = alarm.name.slice(TASK_ALARM_PREFIX.length);
        return (
          alarm.name.startsWith(TASK_ALARM_PREFIX) &&
          (!planned.has(taskId) || due.includes(taskId))
        );
      })
      .map((alarm) => api.alarms.clear(alarm.name)),
  );
  for (const taskId of due)
    void runTask(taskId).catch((error: unknown) =>
      console.warn("Scheduled task failed", error),
    );
  for (const [taskId, at] of planned) {
    if (due.includes(taskId)) continue;
    const existing = alarms.find((alarm) => alarm.name === alarmName(taskId));
    if (existing && Math.abs(existing.scheduledTime - at) < 1_000) continue;
    await api.alarms.create(alarmName(taskId), {
      when: Math.max(at, Date.now()),
    });
  }
}

export function runTask(taskId: string, { manual = false } = {}) {
  if (active.has(taskId)) return Promise.resolve(false);
  active.add(taskId);
  const run = queue
    .then(() => runQueued(taskId, manual))
    .finally(() => active.delete(taskId));
  queue = run.catch(() => undefined);
  return run.then(async (followUp) => {
    if (!followUp) return false;
    await followUp();
    return true;
  });
}

const MANUAL_OVERRIDES: Array<string | undefined> = [
  undefined,
  "disabled",
  "allPaused",
  ...Object.values(TASK_PAUSE),
];
const DUE_SLACK_MS = 1_000;

function dueNow(task: ScheduledTask, state: TaskState, context: RunContext) {
  const now = Date.now() + DUE_SLACK_MS;
  const at = runnableAt(task, state, context, now);
  return at !== undefined && at <= now;
}

async function runnable(taskId: string, manual: boolean) {
  const task = await findTask(taskId);
  if (!task) return undefined;
  const state = taskState(await storage.taskStates.get(), taskId);
  const context = await loadRunContext();
  if (!taskApproved(task, state)) return undefined;
  const reason = idleReason(task, state, context);
  if (manual)
    return MANUAL_OVERRIDES.includes(reason) ? { task, state } : undefined;
  return !reason && dueNow(task, state, context) ? { task, state } : undefined;
}

async function runQueued(taskId: string, manual: boolean) {
  const found = await runnable(taskId, manual);
  if (!found) return false;
  const { task, state } = found;
  const attempt = nextAttempt(state);
  const startedAt = Date.now();
  const eventTask = task.trigger.kind === "event";
  let batch: PendingEvents | undefined;
  await updateTaskState(taskId, (current) => {
    batch = eventTask ? current.events : undefined;
    return {
      ...current,
      retrying: undefined,
      running: { startedAt, attempt, ...(batch ? { events: batch } : {}) },
      ...(eventTask ? { events: undefined } : {}),
      ...(eventTask && !manual
        ? {
            eventRuns: [
              ...recentEventRuns(current.eventRuns, startedAt),
              startedAt,
            ],
          }
        : {}),
    };
  });
  const memory = { ...state, events: batch };
  const hooks = {
    onChat: (chatId: string) =>
      void updateTaskState(taskId, (current) => ({
        ...current,
        running: current.running && { ...current.running, chatId },
      })),
    onTab: (tabId: number | undefined) =>
      void updateTaskState(taskId, (current) => ({ ...current, tabId })),
  };
  let end: RunEnd;
  try {
    end =
      task.trigger.kind === "watch"
        ? await taskRunner.runWatch(task, memory, hooks)
        : task.trigger.kind === "event"
          ? await taskRunner.runEventTask(task, memory, hooks)
          : await taskRunner.runTimeTask(task, memory, hooks);
  } catch (error) {
    end = {
      failed: true,
      result: {
        status: TASK_RESULT.failed,
        at: Date.now(),
        summary: errorMessage(error),
      },
    };
  }
  return recordRun(task, end, manual);
}

async function recordRun(
  task: ScheduledTask,
  end: RunEnd,
  manual: boolean,
): Promise<() => Promise<void>> {
  const now = await findTask(task.id);
  if (!now) {
    await dropTaskStates([task.id]);
    return async () => {};
  }
  if (!sameDefinition(now, task)) return recordOutdatedRun(task, end);
  let notice: Notice | null = null;
  let replacedChat: string | undefined;
  await storage.taskStates.update((states) => {
    const current = taskState(states, task.id);
    const next = afterRun(task, current, end, Date.now());
    notice =
      next.notice === "modelOutage" &&
      end.outage &&
      outageKnown(states, task.id, end.outage)
        ? null
        : next.notice;
    replacedChat =
      end.outage && current.modelOutage?.chatId !== end.result.chatId
        ? current.modelOutage?.chatId
        : undefined;
    const state =
      manual && !task.enabled
        ? { ...next.state, nextRunAt: undefined }
        : next.state;
    return endOutage({ ...states, [task.id]: state }, end.reached);
  });
  return async () => {
    if (replacedChat) await deleteChats([replacedChat]);
    if (notice) await notifyTask(task, notice, end.result, end.outage);
    await armTasks();
  };
}

async function recordOutdatedRun(task: ScheduledTask, end: RunEnd) {
  await storage.taskStates.update((states) =>
    endOutage(
      {
        ...states,
        [task.id]: {
          ...taskState(states, task.id),
          running: undefined,
          retrying: undefined,
        },
      },
      end.reached,
    ),
  );
  return armTasks;
}

async function recoverTasks() {
  const tasks = await storage.tasks.get();
  const now = Date.now();
  const notices: Array<[ScheduledTask, Notice]> = [];
  const tabs: number[] = [];
  const chats: string[] = [];
  await storage.taskStates.update((states) => {
    const next = { ...states };
    for (const task of tasks) {
      const state = taskState(states, task.id);
      if (!state.running || active.has(task.id)) continue;
      if (state.tabId !== undefined) tabs.push(state.tabId);
      if (state.running.chatId) chats.push(state.running.chatId);
      const recovered = recoverInterrupted(task, state, now);
      next[task.id] = { ...recovered.state, tabId: undefined };
      if (recovered.notice) notices.push([task, recovered.notice]);
    }
    return next;
  });
  await Promise.all([
    ...tabs.map(closeTaskTab),
    ...chats.map((chatId) => closeAgentTabs({ chatId })),
  ]);
  for (const [task, notice] of notices)
    await notifyTask(task, notice, {
      status: TASK_RESULT.failed,
      at: now,
    });
}

export async function markTasksSeen() {
  await storage.taskStates.update((states) =>
    Object.values(states).some((state) => state.unseen)
      ? Object.fromEntries(
          Object.entries(states).map(([id, state]) => [
            id,
            { ...state, unseen: undefined },
          ]),
        )
      : states,
  );
}

export async function resumeTask(taskId: string) {
  await updateTaskState(taskId, (current) => ({
    ...current,
    pausedBy: undefined,
    failures: 0,
    nextRunAt: undefined,
    lastRunAt: current.lastRunAt === undefined ? undefined : Date.now(),
  }));
  await armTasks();
  return true;
}

export function handleTaskMessage(
  message: unknown,
  sendResponse: (reply: unknown) => void,
) {
  if (!isTaskMessage(message)) return false;
  return respondWith(
    tasksReady().then(() => answerTaskMessage(message)),
    sendResponse,
  );
}

async function answerTaskMessage(message: TaskMessage) {
  if (message.type === TASK_MESSAGE.seen) {
    await markTasksSeen();
    return true;
  }
  if (message.type === TASK_MESSAGE.resume) return resumeTask(message.taskId);
  return startTaskRun(message.taskId);
}

export async function startTaskRun(taskId: string) {
  await tasksReady();
  const starts = !active.has(taskId) && !!(await runnable(taskId, true));
  if (starts)
    void runTask(taskId, { manual: true }).catch((error: unknown) =>
      console.warn("Task run failed", error),
    );
  return starts;
}

let ready: Promise<void> | undefined;

export function tasksReady() {
  ready ??= (async () => {
    await ensureTaskDevice();
    await recoverTasks();
  })().catch((error: unknown) =>
    console.warn("Failed to recover tasks", error),
  );
  return ready;
}

export function setupTasks() {
  const api = getBrowserApi();
  setupTaskNotificationClicks();
  api.alarms?.onAlarm.addListener((alarm) => {
    if (!alarm.name.startsWith(TASK_ALARM_PREFIX)) return;
    void tasksReady()
      .then(() => runTask(alarm.name.slice(TASK_ALARM_PREFIX.length)))
      .catch((error: unknown) => console.warn("Scheduled task failed", error));
  });
  const rearm = () =>
    void tasksReady()
      .then(armTasks)
      .catch((error: unknown) =>
        console.warn("Failed to schedule tasks", error),
      );
  storage.tasks.watch(rearm);
  storage.taskDeviceId.watch(rearm);
  listenTaskEvents(
    (event, origin) =>
      void tasksReady()
        .then(() => recordTaskEvent(event, origin))
        .then((matched) => (matched ? armTasks() : undefined))
        .catch((error: unknown) =>
          console.warn("Failed to record a task event", error),
        ),
  );
  const listDevice = () =>
    void tasksReady()
      .then(() => ensureTaskDevice())
      .catch((error: unknown) =>
        console.warn("Failed to update the task device", error),
      );
  storage.syncDeviceId.watch(listDevice);
  storage.taskDevices.watch(listDevice);
  storage.preferences.watch((next, previous) => {
    if (next.tasksPaused !== previous.tasksPaused) rearm();
  });
  storage.taskStates.watch((next, previous) => {
    if (approvalsOf(next) !== approvalsOf(previous)) rearm();
  });
  const badge = () =>
    void updateTaskBadge().catch((error: unknown) =>
      console.warn("Failed to update the task badge", error),
    );
  for (const item of [
    storage.taskStates,
    storage.tasks,
    storage.taskDeviceId,
  ] as const)
    item.watch(badge);
  void (async () => {
    await tasksReady();
    await armTasks();
    await updateTaskBadge();
  })().catch((error: unknown) => console.warn("Failed to start tasks", error));
}
