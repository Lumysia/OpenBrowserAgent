import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { poll } from "./chromium.mjs";

export const teach = (panel, message) =>
  panel.call((message) => chrome.runtime.sendMessage(message), message);

export const teachSessions = (panel) =>
  panel.call(
    async (key) => (await chrome.storage.session.get(key))[key] || {},
    STORAGE_KEYS.teachSessions,
  );

export const teachSession = async (panel, tabId) =>
  Object.values(await teachSessions(panel)).find((session) =>
    session.tabIds.includes(tabId),
  );

export const tabIdOf = (panel, suffix) =>
  poll(() =>
    panel.call(
      async (suffix) =>
        (await chrome.tabs.query({})).find((tab) => tab.url.endsWith(suffix))
          ?.id,
      suffix,
    ),
  );

export const recorderActive = (panel, tabId) =>
  panel.call(
    async (tabId) =>
      (
        await chrome.scripting
          .executeScript({
            target: { tabId, frameIds: [0] },
            func: () => !!globalThis.__obaTeachRecorderActive,
          })
          .catch(() => [])
      )[0]?.result === true,
    tabId,
  );

export const waitForRecorder = (panel, tabId) =>
  poll(() => recorderActive(panel, tabId));
