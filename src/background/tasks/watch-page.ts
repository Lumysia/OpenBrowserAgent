import { getBrowserApi } from "../../shared/browser-api";
import { delay } from "../../shared/cancellation";
import type { TaskTrigger } from "../../shared/tasks/types";
import { adoptAgentTab } from "../agent-tabs";
import { callPage } from "../page-agent";
import { waitTabComplete } from "../tools/tabs";

type WatchTrigger = Extract<TaskTrigger, { kind: "watch" }>;

const EMPTY_RETRIES = 3;
const EMPTY_RETRY_MS = 1_000;

export const TASK_OWNER_PREFIX = "task:";

export function taskTabOwner(taskId: string) {
  return { chatId: `${TASK_OWNER_PREFIX}${taskId}` };
}

export async function openTaskTab(taskId: string, url: string) {
  const api = getBrowserApi();
  const tab = await api.tabs.create({ url, active: false });
  if (tab.id === undefined) throw new Error("Could not open the page.");
  await adoptAgentTab(taskTabOwner(taskId), tab).catch(() => undefined);
  await waitTabComplete(tab.id);
  return tab.id;
}

export async function pageUnreachable(tabId?: number) {
  if (globalThis.navigator?.onLine === false) return true;
  const navigation = getBrowserApi().webNavigation;
  if (tabId === undefined || !navigation?.getFrame) return false;
  const frame = await Promise.resolve()
    .then(() => navigation.getFrame({ tabId, frameId: 0 }))
    .catch(() => undefined);
  return frame?.errorOccurred === true;
}

export async function closeTaskTab(tabId: number | undefined) {
  if (tabId === undefined) return;
  await getBrowserApi()
    .tabs.remove(tabId)
    .catch(() => undefined);
}

export async function readWatchedText(tabId: number, trigger: WatchTrigger) {
  for (let attempt = 1; ; attempt++) {
    const { value } = await callPage<{ text: string | null }>(
      tabId,
      "watchedText",
      { selector: trigger.selector || "" },
    );
    if (value.text === null && attempt >= EMPTY_RETRIES)
      throw new Error(
        `The watched part of the page (${trigger.selector}) is not on ${trigger.url}.`,
      );
    if (value.text?.trim() || attempt >= EMPTY_RETRIES) return value.text || "";
    await delay(EMPTY_RETRY_MS);
  }
}
