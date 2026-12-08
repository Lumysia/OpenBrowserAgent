import { getActiveTab } from "../shared/browser";
import { selectedTextsFromMetadata } from "../shared/selected-text";
import { getBrowserApi } from "../shared/browser-api";
import { sessionRecord } from "../shared/session-record";
import { STORAGE_KEYS } from "../shared/storage-keys";
import type { AttachmentTab, ChatMessage } from "../shared/types";
import { xmlTag } from "../shared/xml";
import { refuseRecordingTab } from "./teach/guard";
import { assertPage, type PageGuard } from "./tasks/page-guard";

const REMEMBERED_CHATS = 100;

const runTabs = sessionRecord<Record<string, number>>(
  STORAGE_KEYS.runTabs,
  () => ({}),
);

export type RunTab = {
  readonly id: number | undefined;
  target(tabId: unknown): Promise<chrome.tabs.Tab & { id: number }>;
  use(tab: Pick<chrome.tabs.Tab, "id" | "title">): void;
};

export const RUN_TAB_ID_PARAM = {
  type: "number",
  description:
    "Defaults to the tab you are working on (see working_tab), not the tab the user has open now.",
};

const working = new Set<RunTab>();

export async function whileWorking<T>(tab: RunTab, work: () => Promise<T>) {
  working.add(tab);
  try {
    return await work();
  } finally {
    working.delete(tab);
  }
}

export function tabsInUse() {
  return [...working].flatMap((tab) => (tab.id === undefined ? [] : [tab.id]));
}

function tabIdArg(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

async function getTab(id: number) {
  const tab = await Promise.resolve()
    .then(() => getBrowserApi().tabs.get(id))
    .catch(() => undefined);
  return tab ? { ...tab, id } : undefined;
}

function remember(chatId: string, tabId: number) {
  if (!chatId) return;
  runTabs
    .update((stored) => {
      const record = { ...stored };
      delete record[chatId];
      record[chatId] = tabId;
      return Object.fromEntries(
        Object.entries(record).slice(-REMEMBERED_CHATS),
      );
    })
    .catch(() => undefined);
}

async function rememberedTab(chatId: string) {
  return tabIdArg((await runTabs.get())[chatId]);
}

export function createRunTab(
  chatId: string,
  start?: Pick<chrome.tabs.Tab, "id" | "title">,
  page?: PageGuard,
): RunTab {
  let current = start?.id === undefined ? undefined : { ...start };
  const runTab: RunTab = {
    get id() {
      return current?.id;
    },
    use(tab) {
      if (tab.id === undefined) return;
      const changed = tab.id !== current?.id;
      current = { id: tab.id, title: tab.title };
      if (changed) remember(chatId, tab.id);
    },
    async target(value) {
      const named = tabIdArg(value);
      if (named) {
        const tab = await getTab(named);
        if (!tab)
          throw new Error(
            `Tab ${named} does not exist. Use tabs (action list) to see open tabs.`,
          );
        await refuseRecordingTab(named);
        await assertPage(page, tab.id);
        runTab.use(tab);
        return tab;
      }
      if (current?.id === undefined)
        throw new Error(
          "There is no tab to work on. Use tabs (action list) and pass a tabId, or open a page with tabs.",
        );
      const tab = await getTab(current.id);
      if (!tab)
        throw new Error(
          `The tab you were working on (tab ${current.id}${current.title ? `: ${current.title}` : ""}) was closed. Use tabs (action list) and pass a tabId, or open the page again with tabs.`,
        );
      await refuseRecordingTab(tab.id);
      await assertPage(page, tab.id);
      current.title = tab.title;
      return tab;
    },
  };
  return runTab;
}

function messageTabIds(message: ChatMessage | undefined) {
  const attached = Array.isArray(message?.metadata?.attachedTabs)
    ? (message.metadata.attachedTabs as AttachmentTab[])
    : [];
  return [
    ...attached.map((tab) => tab?.id),
    ...selectedTextsFromMetadata(message?.metadata).map((text) => text.tabId),
  ];
}

export async function startRunTab(
  chatId: string,
  latest: ChatMessage | undefined,
  handed?: number,
) {
  const remembered = await rememberedTab(chatId);
  let start: (chrome.tabs.Tab & { id: number }) | undefined;
  for (const value of [handed, ...messageTabIds(latest), remembered]) {
    const id = tabIdArg(value);
    start = id === undefined ? undefined : await getTab(id);
    if (start) break;
  }
  if (!start) {
    const active = await getActiveTab();
    if (active?.id !== undefined)
      start = active as chrome.tabs.Tab & { id: number };
  }
  const earlier =
    remembered !== undefined && remembered !== start?.id
      ? await getTab(remembered)
      : undefined;
  const tab = createRunTab(chatId, start);
  if (start) tab.use(start);
  return { tab, start, earlier };
}

export async function handedRunTab(
  chatId: string,
  handed?: number,
  page?: PageGuard,
) {
  const id = tabIdArg(handed);
  const start = id === undefined ? undefined : await getTab(id);
  const tab = createRunTab(chatId, start, page);
  if (start) tab.use(start);
  return { tab, start, earlier: undefined };
}

function tabText(tab: chrome.tabs.Tab) {
  return `tab ${tab.id} (${tab.title || "untitled"} | ${tab.url || ""})`;
}

export function workingTabNote(
  start: chrome.tabs.Tab | undefined,
  earlier: chrome.tabs.Tab | undefined,
) {
  const lines = [
    start
      ? `Tools without a tabId work on ${tabText(start)}.`
      : "No tab is selected: pass a tabId, or open a page with tabs.",
    earlier
      ? `Earlier in this chat you worked on ${tabText(earlier)}; pass its tabId to continue there.`
      : "",
  ].filter(Boolean);
  return xmlTag("working_tab", lines.join(" "));
}
