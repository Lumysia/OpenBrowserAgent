import { getBrowserApi } from "../../shared/browser-api";
import { storage } from "../../shared/storage";
import {
  eventMatches,
  eventRunAt,
  withEvent,
  type TaskEvent,
} from "../../shared/tasks/events";
import { idleReason } from "../../shared/tasks/lifecycle";
import { taskState } from "../../shared/tasks/normalize";
import { loadRunContext } from "../../shared/tasks/run-context";
import type { TaskStates } from "../../shared/tasks/types";
import { agentTabIds } from "../agent-tabs";
import { downloadOwner } from "../downloads/tracker";
import { countPageCommits, pageGeneration } from "./page-guard";
import { TASK_OWNER_PREFIX, taskTabOwner } from "./watch-page";

export type EventOrigin = { downloadId?: number };

async function taskRunTabs(states: TaskStates) {
  const tabs = new Set<number>();
  for (const [taskId, state] of Object.entries(states)) {
    const running = state.running;
    if (!running) continue;
    if (state.tabId !== undefined) tabs.add(state.tabId);
    for (const event of running.events?.recent ?? [])
      if (event.tabId !== undefined) tabs.add(event.tabId);
    const owners = [
      taskTabOwner(taskId),
      ...(running.chatId ? [{ chatId: running.chatId }] : []),
    ];
    for (const owner of owners)
      for (const tabId of await agentTabIds(owner)) tabs.add(tabId);
  }
  return tabs;
}

async function taskDownload(downloadId: number) {
  const owner = await downloadOwner(downloadId);
  return !!owner?.fromTask || !!owner?.chat?.startsWith(TASK_OWNER_PREFIX);
}

async function fromTaskRun(
  event: TaskEvent,
  origin: EventOrigin,
  states: TaskStates,
) {
  if (
    origin.downloadId !== undefined &&
    (await taskDownload(origin.downloadId))
  )
    return true;
  if (event.tabId === undefined) return false;
  if (!Object.values(states).some((state) => state.running)) return false;
  return (await taskRunTabs(states)).has(event.tabId);
}

export async function recordTaskEvent(
  event: TaskEvent,
  origin: EventOrigin = {},
) {
  const [tasks, states, context] = await Promise.all([
    storage.tasks.get(),
    storage.taskStates.get(),
    loadRunContext(),
  ]);
  if (await fromTaskRun(event, origin, states)) return false;
  const matched = tasks.filter(
    (task) =>
      task.trigger.kind === "event" &&
      eventMatches(task.trigger, event) &&
      !idleReason(task, taskState(states, task.id), context),
  );
  if (!matched.length) return false;
  await storage.taskStates.update((current) => {
    const next = { ...current };
    for (const task of matched) {
      if (task.trigger.kind !== "event") continue;
      const state = taskState(current, task.id);
      const events = withEvent(state.events, event);
      next[task.id] = {
        ...state,
        events,
        nextRunAt: eventRunAt(task.trigger, events, state.eventRuns, event.at),
      };
    }
    return next;
  });
  return true;
}

function fileName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

export function listenTaskEvents(
  handle: (event: TaskEvent, origin?: EventOrigin) => void,
) {
  const api = getBrowserApi();
  countPageCommits();
  api.webNavigation?.onCompleted.addListener((details) => {
    if (details.frameId !== 0 || details.tabId < 0) return;
    if (!/^https?:/i.test(details.url)) return;
    const event: TaskEvent = {
      kind: "pageLoaded",
      at: Date.now(),
      url: details.url,
      tabId: details.tabId,
      ...(details.documentId ? { documentId: details.documentId } : {}),
    };
    void Promise.all([
      api.tabs.get(details.tabId).catch(() => undefined),
      pageGeneration(details.tabId),
    ])
      .then(([tab, generation]) =>
        handle({
          ...event,
          generation,
          ...(tab?.title ? { title: tab.title } : {}),
        }),
      )
      .catch((error: unknown) =>
        console.warn("Failed to read a loaded page", error),
      );
  });
  api.runtime.onStartup?.addListener(() =>
    handle({ kind: "browserStarted", at: Date.now() }),
  );
  api.downloads?.onChanged.addListener((delta) => {
    if (delta.state?.current !== "complete") return;
    void api.downloads
      .search({ id: delta.id })
      .then(([item]) => {
        if (!item) return;
        handle(
          {
            kind: "downloadFinished",
            at: Date.now(),
            url: item.finalUrl || item.url,
            ...(item.filename ? { file: fileName(item.filename) } : {}),
            ...(item.mime ? { mime: item.mime } : {}),
            ...(item.fileSize >= 0 ? { bytes: item.fileSize } : {}),
          },
          { downloadId: item.id },
        );
      })
      .catch((error: unknown) =>
        console.warn("Failed to read a finished download", error),
      );
  });
}
