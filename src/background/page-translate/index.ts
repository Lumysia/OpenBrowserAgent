import { getMessages } from "../../shared/i18n";
import { respondWith, type RuntimeReply } from "../../shared/runtime-messages";
import {
  PAGE_TRANSLATE_COMMAND,
  PAGE_TRANSLATE_MESSAGE,
  PAGE_TRANSLATE_PORT,
  PAGE_TRANSLATE_TOAST_MS,
  type PageTranslateEvent,
  type PageTranslateRequest,
  type PageTranslateStartMessage,
  type PageTranslateStateMessage,
  type PageTranslateToggleMessage,
  type PageTranslateView,
} from "../../shared/page-translate/protocol";
import { normalizePageTranslateSettings } from "../../shared/page-translate/settings";
import { PAGE_SCRIPT } from "../../shared/page-scripts";
import { storage } from "../../shared/storage";
import { getBrowserApi } from "../../shared/browser-api";
import { flashBadge, showPageNote } from "../page-feedback";
import { pageToastTheme } from "../page-toast";
import { startVideoSubtitles, stopVideoSubtitles } from "../video-subtitles";
import { createPageSession } from "./session";
import { setTabTranslated, watchTabs } from "./tab-state";
import { watchTranslateMode, type TranslateMode } from "./translate-mode";

type Sender = chrome.runtime.MessageSender;

const ports = new Set<chrome.runtime.Port>();
let translateMode: TranslateMode | undefined;

export function setupPageTranslate() {
  watchTabs();
  translateMode = watchTranslateMode(startPageTranslation);
  getBrowserApi().runtime.onConnect.addListener((port) => {
    if (port.name === PAGE_TRANSLATE_PORT) handlePort(port);
  });
  getBrowserApi().commands?.onCommand.addListener((command, tab) => {
    if (command === PAGE_TRANSLATE_COMMAND) void toggleWithShortcut(tab);
  });
  let announced: string | undefined;
  storage.preferences.watch((preferences) => {
    const { display, translateMenus } = normalizePageTranslateSettings(
      preferences.pageTranslate,
    );
    const view: PageTranslateView = { display, translateMenus };
    const key = JSON.stringify(view);
    if (key === announced) return;
    announced = key;
    const event: PageTranslateEvent = { type: "view", view };
    for (const port of ports) port.postMessage(event);
  });
}

export function handlePageTranslateMessage(
  message: unknown,
  sender: Sender,
  sendResponse: (reply: RuntimeReply) => void,
) {
  const request = (message || {}) as Partial<PageTranslateStateMessage>;
  if (request.type !== PAGE_TRANSLATE_MESSAGE.state) return false;
  const tabId = sender.tab?.id;
  return respondWith(
    tabId !== undefined && !sender.frameId
      ? setTabTranslated(tabId, request.translated === true)
      : Promise.resolve(),
    sendResponse,
  );
}

export async function togglePageTranslation(tab: chrome.tabs.Tab | undefined) {
  if (tab?.id === undefined) return;
  const tabId = tab.id;
  const message: PageTranslateToggleMessage = {
    type: PAGE_TRANSLATE_MESSAGE.toggle,
  };
  const { injected, translated } = await messagePage(tabId, message);
  if (translated !== undefined) {
    await Promise.all([
      translateMode?.set(tabId, translated),
      translated ? startVideoSubtitles(tabId) : stopVideoSubtitles(tabId),
    ]);
    return;
  }
  const [language, preferences] = await Promise.all([
    storage.language.get(),
    storage.preferences.get(),
  ]);
  const messages = getMessages(language).pageTranslate;
  const noted =
    injected &&
    (await showPageNote(
      tabId,
      messages.notStarted,
      pageToastTheme(preferences.colorScheme, preferences.accentColor),
      { tone: "error", durationMs: PAGE_TRANSLATE_TOAST_MS },
    ));
  if (!noted) await flashBadge(tabId, messages.unavailablePage);
}

async function toggleWithShortcut(tab: chrome.tabs.Tab | undefined) {
  const [active] = tab
    ? [tab]
    : await getBrowserApi().tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
  await togglePageTranslation(active);
}

async function startPageTranslation(tabId: number) {
  const message: PageTranslateStartMessage = {
    type: PAGE_TRANSLATE_MESSAGE.start,
  };
  const { translated } = await messagePage(tabId, message);
  if (translated !== undefined) await setTabTranslated(tabId, translated);
}

async function messagePage(
  tabId: number,
  message: PageTranslateToggleMessage | PageTranslateStartMessage,
) {
  const api = getBrowserApi();
  const send = () =>
    api.tabs.sendMessage(tabId, message, { frameId: 0 }).then(
      (reply: unknown) => {
        const translated = (reply as { translated?: unknown } | undefined)
          ?.translated;
        return typeof translated === "boolean" ? translated : undefined;
      },
      () => undefined,
    );
  const first = await send();
  if (first !== undefined) return { injected: false, translated: first };
  const injected = await api.scripting
    .executeScript({
      target: { tabId, frameIds: [0] },
      files: [PAGE_SCRIPT.pageTranslate],
    })
    .then(
      () => true,
      () => false,
    );
  return { injected, translated: injected ? await send() : undefined };
}

function handlePort(port: chrome.runtime.Port) {
  const controller = new AbortController();
  const post = (event: PageTranslateEvent) => {
    if (!controller.signal.aborted) port.postMessage(event);
  };
  ports.add(port);
  port.onDisconnect.addListener(() => {
    ports.delete(port);
    controller.abort();
  });
  const handle = createPageSession(post, controller.signal);
  port.onMessage.addListener((request: PageTranslateRequest) =>
    handle(request),
  );
}
