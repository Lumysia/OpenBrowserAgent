import { getBrowserApi } from "../../shared/browser-api";
import { sessionRecord } from "../../shared/session-record";
import { STORAGE_KEYS } from "../../shared/storage-keys";
import type { TaskEvent } from "../../shared/tasks/events";

export type PageGuard = {
  tabId: number;
  documentId?: string;
  generation: number;
  reached?: boolean;
};

const generations = sessionRecord<Record<string, number>>(
  STORAGE_KEYS.pageGenerations,
  () => ({}),
);

function bump(tabId: number) {
  return generations.update((record) => ({
    ...record,
    [tabId]: (record[tabId] ?? 0) + 1,
  }));
}

export async function pageGeneration(tabId: number) {
  return (await generations.update((record) => record))[tabId] ?? 0;
}

export function countPageCommits() {
  const api = getBrowserApi();
  const onTopFrame = (details: { tabId: number; frameId: number }) => {
    if (details.frameId !== 0 || details.tabId < 0) return;
    void bump(details.tabId).catch((error: unknown) =>
      console.warn("Failed to count a page change", error),
    );
  };
  api.webNavigation?.onCommitted?.addListener(onTopFrame);
  api.webNavigation?.onHistoryStateUpdated?.addListener(onTopFrame);
  api.webNavigation?.onReferenceFragmentUpdated?.addListener(onTopFrame);
  api.tabs?.onRemoved?.addListener((tabId) => {
    void generations
      .update((record) => {
        const next = { ...record };
        delete next[tabId];
        return next;
      })
      .catch(() => undefined);
  });
}

export async function pageNow(tabId: number) {
  const api = getBrowserApi();
  const tab = await api.tabs.get(tabId).catch(() => undefined);
  if (!tab) return undefined;
  const frame = await Promise.resolve()
    .then(() => api.webNavigation?.getFrame({ tabId, frameId: 0 }))
    .catch(() => undefined);
  return {
    documentId: frame?.documentId,
    generation: await pageGeneration(tabId),
  };
}

export async function pageStill(guard: PageGuard) {
  const now = await pageNow(guard.tabId);
  if (!now || now.generation !== guard.generation) return false;
  return !guard.documentId || now.documentId === guard.documentId;
}

export const PAGE_MOVED =
  "The page this task was started for is no longer open in its tab: the user closed it or the tab now shows another page. Do not act on that tab; finish now and say that the page changed.";

export async function assertPage(guard: PageGuard | undefined, tabId: number) {
  if (!guard || tabId !== guard.tabId) return;
  if (!(await pageStill(guard))) throw new Error(PAGE_MOVED);
  guard.reached = true;
}

function guardOf(event: TaskEvent): PageGuard | undefined {
  return event.tabId === undefined || event.generation === undefined
    ? undefined
    : {
        tabId: event.tabId,
        generation: event.generation,
        ...(event.documentId ? { documentId: event.documentId } : {}),
      };
}

export async function boundPage(events: TaskEvent[]) {
  for (const event of [...events].reverse()) {
    if (event.kind !== "pageLoaded") continue;
    const guard = guardOf(event);
    if (guard && (await pageStill(guard))) return guard;
  }
  return undefined;
}
