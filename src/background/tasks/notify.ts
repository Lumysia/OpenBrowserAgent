import { getBrowserApi } from "../../shared/browser-api";
import { getMessages, languageOf } from "../../shared/i18n";
import type { ReplyFailure } from "../../shared/reply-failure";
import {
  replyFailureName,
  replyFailureText,
} from "../../shared/reply-failure-text";
import { storage } from "../../shared/storage";
import {
  SIDE_PANEL_TASK,
  type SidePanelHandoffRequest,
} from "../../shared/side-panel-handoff";
import type {
  ScheduledTask,
  TaskResult,
  TaskStates,
} from "../../shared/tasks/types";
import {
  idleReason,
  type Notice,
  type RunContext,
} from "../../shared/tasks/lifecycle";
import { taskState } from "../../shared/tasks/normalize";
import { loadRunContext } from "../../shared/tasks/run-context";
import { notificationsApi } from "../../shared/tasks/notifications";
import { handOffToSidePanelWhenKnown } from "../side-panel-handoff";

const NOTIFICATION_PREFIX = "oba-task:";
const ICON_PATH = "/icons/128.png";
const BADGE_MAX = 99;

const NOTICES: Notice[] = [
  "result",
  "met",
  "needsUser",
  "paused",
  "needsOk",
  "modelOutage",
];

export function notificationId(
  notice: Notice,
  taskId: string,
  chatId?: string,
  windowId?: number,
) {
  return `${NOTIFICATION_PREFIX}${notice}:${taskId}:${chatId || ""}:${windowId ?? ""}`;
}

export function parseNotificationId(id: string) {
  if (!id.startsWith(NOTIFICATION_PREFIX)) return undefined;
  const [notice, taskId, chatId, windowText] = id
    .slice(NOTIFICATION_PREFIX.length)
    .split(":");
  if (!NOTICES.includes(notice as Notice) || !taskId) return undefined;
  const windowId = windowText ? Number(windowText) : undefined;
  return {
    notice: notice as Notice,
    taskId,
    chatId: chatId || undefined,
    windowId: Number.isInteger(windowId) ? windowId : undefined,
  };
}

async function lastFocusedWindowId() {
  return (
    await Promise.resolve()
      .then(() => getBrowserApi().windows?.getLastFocused())
      .catch(() => undefined)
  )?.id;
}

async function outageText(failure: ReplyFailure) {
  const language = await storage.language.get();
  const messages = getMessages(language);
  const name = replyFailureName(
    failure,
    await storage.provider.get(),
    messages,
  );
  const reason = name
    ? replyFailureText(failure, name, messages, languageOf(messages))
    : messages.tasks.notify.modelUnreachable;
  return `${reason} ${messages.tasks.notify.modelOutage}`;
}

export async function notifyTask(
  task: ScheduledTask,
  notice: Notice,
  result: TaskResult,
  outage?: ReplyFailure,
) {
  const api = notificationsApi();
  if (!api) return;
  const t = getMessages(await storage.language.get()).tasks;
  const title = task.title || t.untitled;
  const message =
    notice === "modelOutage" && outage
      ? await outageText(outage)
      : notice === "needsOk"
        ? t.notify.needsOk
        : notice === "paused"
          ? t.notify.paused
          : notice === "needsUser"
            ? result.summary || t.notify.needsUser
            : result.summary ||
              (notice === "met" ? t.notify.conditionMet : t.notify.finished);
  const windowId = await lastFocusedWindowId();
  await api
    .create(
      notificationId(
        notice,
        task.id,
        notice === "modelOutage" ? undefined : result.chatId,
        windowId,
      ),
      {
        type: "basic",
        iconUrl: getBrowserApi().runtime.getURL(ICON_PATH),
        title:
          notice === "modelOutage"
            ? t.notify.titlePrefix[notice]
            : `${t.notify.titlePrefix[notice]} · ${title}`,
        message,
      },
    )
    .catch((error: unknown) =>
      console.warn("Failed to show a task notification", error),
    );
}

let focusedWindowId: number | undefined;

function trackFocusedWindow() {
  const windows = getBrowserApi().windows;
  if (!windows) return;
  windows
    .getLastFocused()
    .then((window) => (focusedWindowId ??= window.id))
    .catch(() => undefined);
  windows.onFocusChanged?.addListener((windowId) => {
    if (windowId !== windows.WINDOW_ID_NONE) focusedWindowId = windowId;
  });
}

async function noticeTarget(
  parsed: NonNullable<ReturnType<typeof parseNotificationId>>,
): Promise<SidePanelHandoffRequest> {
  const chatId =
    parsed.notice === "modelOutage"
      ? taskState(await storage.taskStates.get(), parsed.taskId).modelOutage
          ?.chatId
      : parsed.chatId;
  return chatId
    ? { task: SIDE_PANEL_TASK.openChat, chatId }
    : { task: SIDE_PANEL_TASK.openTasks };
}

export function setupTaskNotificationClicks() {
  const api = notificationsApi();
  if (!api) return;
  trackFocusedWindow();
  api.onClicked.addListener((id) => {
    const parsed = parseNotificationId(id);
    if (!parsed) return;
    void api.clear(id).catch(() => undefined);
    handOffToSidePanelWhenKnown(
      { windowId: parsed.windowId ?? focusedWindowId } as chrome.tabs.Tab,
      () => noticeTarget(parsed),
    ).catch(console.warn);
  });
}

export function badgeCount(
  tasks: ScheduledTask[],
  states: TaskStates,
  context: RunContext,
) {
  return tasks.filter((task) => {
    const state = taskState(states, task.id);
    return state.unseen || idleReason(task, state, context) === "needsOk";
  }).length;
}

export async function updateTaskBadge() {
  const api = getBrowserApi();
  const action = api.action ?? api.browserAction;
  if (!action?.setBadgeText) return;
  const [tasks, states, context] = await Promise.all([
    storage.tasks.get(),
    storage.taskStates.get(),
    loadRunContext(),
  ]);
  const count = badgeCount(tasks, states, context);
  await action
    .setBadgeText({ text: count ? String(Math.min(count, BADGE_MAX)) : "" })
    .catch(() => undefined);
}
