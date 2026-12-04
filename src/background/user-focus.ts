import { getBrowserApi } from "../shared/browser-api";

type Watch = {
  stop(): Promise<number[]>;
};

export async function watchOpenedTabs(sourceTabId: number): Promise<Watch> {
  const api = getBrowserApi();
  const active = new Map<number, number>();
  const before = new Map<number, number>();
  let userWindow: number | undefined;
  const opened: number[] = [];
  const restoring: Promise<void>[] = [];

  const onActivated = ({
    tabId,
    windowId,
  }: {
    tabId: number;
    windowId: number;
  }) => {
    const current = active.get(windowId);
    if (current !== undefined && current !== tabId)
      before.set(windowId, current);
    active.set(windowId, tabId);
    if (opened.includes(tabId)) restoring.push(putBack(tabId));
  };
  const onFocusChanged = (windowId: number) => {
    if (windowId >= 0 && active.has(windowId)) userWindow = windowId;
  };
  const putBack = async (tabId: number) => {
    const tab = await api.tabs.get(tabId).catch(() => undefined);
    if (!tab?.active) return;
    const known = active.get(tab.windowId);
    const previous = known === tabId ? before.get(tab.windowId) : known;
    if (previous !== undefined) {
      if (previous === sourceTabId) return;
      await api.tabs.update(previous, { active: true }).catch(() => undefined);
    } else if (userWindow !== undefined && userWindow !== tab.windowId)
      await api.windows
        .update(userWindow, { focused: true })
        .catch(() => undefined);
  };
  const found = (tabId: number) => {
    if (opened.includes(tabId)) return;
    opened.push(tabId);
    restoring.push(putBack(tabId));
  };
  const onTarget = (details: { sourceTabId: number; tabId: number }) => {
    if (details.sourceTabId === sourceTabId) found(details.tabId);
  };
  const onCreated = (tab: chrome.tabs.Tab) => {
    if (tab.openerTabId === sourceTabId && tab.id !== undefined) found(tab.id);
  };
  const targets = api.webNavigation?.onCreatedNavigationTarget;
  api.tabs.onActivated.addListener(onActivated);
  api.windows?.onFocusChanged.addListener(onFocusChanged);
  if (targets) targets.addListener(onTarget);
  else api.tabs.onCreated.addListener(onCreated);
  const [tabs, focused] = await Promise.all([
    api.tabs.query({ active: true }).catch(() => [] as chrome.tabs.Tab[]),
    api.windows?.getLastFocused().catch(() => undefined),
  ]);
  for (const tab of tabs)
    if (tab.id !== undefined && !active.has(tab.windowId))
      active.set(tab.windowId, tab.id);
  userWindow ??= focused?.id;
  return {
    async stop() {
      api.tabs.onActivated.removeListener(onActivated);
      api.windows?.onFocusChanged.removeListener(onFocusChanged);
      if (targets) targets.removeListener(onTarget);
      else api.tabs.onCreated.removeListener(onCreated);
      await Promise.all(restoring);
      await Promise.all(opened.map(putBack));
      return opened;
    },
  };
}
