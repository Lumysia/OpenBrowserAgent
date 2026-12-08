import { getBrowserApi } from "../../shared/browser-api";
import type { TaskEvent } from "../../shared/tasks/events";
import { waitTabComplete } from "../tools/tabs";

export type PageGuard = { tabId: number; documentId?: string; url?: string };

async function pageNow(tabId: number) {
  const api = getBrowserApi();
  const tab = await api.tabs.get(tabId).catch(() => undefined);
  if (!tab) return undefined;
  const frame = await Promise.resolve()
    .then(() => api.webNavigation?.getFrame({ tabId, frameId: 0 }))
    .catch(() => undefined);
  return { url: tab.url, documentId: frame?.documentId };
}

export async function pageStill(guard: PageGuard) {
  const now = await pageNow(guard.tabId);
  if (!now) return false;
  return guard.documentId
    ? now.documentId === guard.documentId
    : !!guard.url && now.url === guard.url;
}

export async function followPage(guard: PageGuard) {
  await waitTabComplete(guard.tabId).catch(() => undefined);
  const now = await pageNow(guard.tabId);
  if (!now) return;
  guard.documentId = now.documentId;
  guard.url = now.url;
}

export function guardOf(event: TaskEvent): PageGuard | undefined {
  return event.tabId === undefined
    ? undefined
    : { tabId: event.tabId, documentId: event.documentId, url: event.url };
}

export async function boundPage(events: TaskEvent[]) {
  for (const event of [...events].reverse()) {
    if (event.kind !== "pageLoaded") continue;
    const guard = guardOf(event);
    if (guard && (await pageStill(guard))) return guard;
  }
  return undefined;
}

export const PAGE_MOVED =
  "The page this task was started for is no longer open in its tab: the user closed it or the tab now shows another page. Do not act on that tab; finish now and say that the page changed.";
