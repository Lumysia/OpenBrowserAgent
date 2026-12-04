import { getBrowserApi } from "../../shared/browser-api";

const SESSION_KEY = "page-translate-mode-tabs";

type TabNavigation = {
  tabId: number;
  frameId: number;
  transitionType?: string;
};

type Area = {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
};

type TranslateModeOptions = {
  area?: Area;
  translate(tabId: number): Promise<unknown>;
};

export function createTranslateMode({ area, translate }: TranslateModeOptions) {
  let loaded: Promise<Set<number>> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const tabs = () =>
    (loaded ??= (async () => {
      const values = area ? await area.get(SESSION_KEY).catch(() => ({})) : {};
      const stored = (values as Record<string, unknown>)[SESSION_KEY];
      return new Set(
        Array.isArray(stored)
          ? stored.filter((id): id is number => typeof id === "number")
          : [],
      );
    })());

  const run = <T>(step: (tabs: Set<number>) => Promise<T> | T) => {
    const next = queue.then(async () => step(await tabs()));
    queue = next.catch(() => undefined);
    return next;
  };

  const write = async (current: Set<number>, tabId: number, on: boolean) => {
    if (current.has(tabId) === on) return;
    if (on) current.add(tabId);
    else current.delete(tabId);
    await area?.set({ [SESSION_KEY]: [...current] }).catch(() => undefined);
  };

  return {
    set: (tabId: number, on: boolean) =>
      run((current) => write(current, tabId, on)),
    isOn: (tabId: number) => run((current) => current.has(tabId)),
    committed: (details: TabNavigation) =>
      run((current) => {
        if (details.frameId === 0 && details.transitionType === "reload")
          return write(current, details.tabId, false);
      }),
    ready: (tabId: number, frameId = 0) =>
      run((current) => {
        if (frameId === 0 && current.has(tabId))
          void translate(tabId).catch(() => undefined);
      }),
    opened: (tabId: number, sourceTabId: number) =>
      run((current) =>
        current.has(sourceTabId) ? write(current, tabId, true) : undefined,
      ),
    removed: (tabId: number) => run((current) => write(current, tabId, false)),
    replaced: (addedId: number, removedId: number) =>
      run(async (current) => {
        if (!current.has(removedId)) return;
        await write(current, removedId, false);
        await write(current, addedId, true);
        void translate(addedId).catch(() => undefined);
      }),
  };
}

export type TranslateMode = ReturnType<typeof createTranslateMode>;

export function watchTranslateMode(
  translate: (tabId: number) => Promise<unknown>,
) {
  const api = getBrowserApi();
  const mode = createTranslateMode({ area: api.storage.session, translate });
  const navigation = api.webNavigation;
  navigation?.onCommitted.addListener(
    (details) => void mode.committed(details).catch(() => undefined),
  );
  const ready = (details: TabNavigation) =>
    void mode.ready(details.tabId, details.frameId).catch(() => undefined);
  navigation?.onCreatedNavigationTarget.addListener(
    (details) =>
      void mode
        .opened(details.tabId, details.sourceTabId)
        .catch(() => undefined),
  );
  navigation?.onDOMContentLoaded.addListener(ready);
  navigation?.onHistoryStateUpdated.addListener(ready);
  navigation?.onReferenceFragmentUpdated.addListener(ready);
  api.tabs.onUpdated.addListener((tabId, change) => {
    if (change.status === "complete")
      void mode.ready(tabId).catch(() => undefined);
  });
  api.tabs.onRemoved.addListener(
    (tabId) => void mode.removed(tabId).catch(() => undefined),
  );
  api.tabs.onReplaced?.addListener(
    (addedId, removedId) =>
      void mode.replaced(addedId, removedId).catch(() => undefined),
  );
  return mode;
}
