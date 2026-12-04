import { getMessages } from "../../shared/i18n";
import { normalizePageTranslateSettings } from "../../shared/page-translate/settings";
import { getBrowserApi } from "../../shared/browser-api";
import { PAGE_SCRIPT } from "../../shared/page-scripts";
import { storage } from "../../shared/storage";
import {
  MIN_VIDEO_SIZE,
  VIDEO_SUBTITLES_MESSAGE,
  type VideoSubtitlesConfig,
  type VideoSubtitlesNotes,
  type VideoSubtitlesStartAllMessage,
  type VideoSubtitlesStopAllMessage,
  type VideoSubtitlesToggleMessage,
} from "../../shared/video-subtitles/protocol";
import { showPageNote } from "../page-feedback";
import { pageToastTheme } from "../page-toast";
import { PAGE_TRANSLATE_TOAST_MS } from "../../shared/page-translate/protocol";
import { registerVideoSubtitles } from "./registration";

type Sender = chrome.runtime.MessageSender;

export function setupVideoSubtitles() {
  registerVideoSubtitles();
}

export function handleVideoSubtitlesMessage(
  message: unknown,
  sender: Sender,
  sendResponse: (response: unknown) => void,
) {
  const type = (message as { type?: unknown } | undefined)?.type;
  const tabId = sender.tab?.id;
  const frameId = sender.frameId ?? 0;
  switch (type) {
    case VIDEO_SUBTITLES_MESSAGE.config:
      void subtitlesConfig().then(sendResponse);
      return true;
    case VIDEO_SUBTITLES_MESSAGE.observe:
      if (tabId === undefined) {
        sendResponse({ ok: false });
        return false;
      }
      void getBrowserApi()
        .scripting.executeScript({
          target: { tabId, frameIds: [frameId] },
          world: "MAIN",
          files: [PAGE_SCRIPT.captionObserver],
        })
        .then(
          () => sendResponse({ ok: true }),
          () => sendResponse({ ok: false }),
        );
      return true;
    default:
      return false;
  }
}

export async function toggleVideoSubtitles(
  tab: chrome.tabs.Tab | undefined,
  frameId: number,
  srcUrl?: string,
) {
  if (tab?.id === undefined) return;
  await toggleInFrame(tab.id, frameId, srcUrl);
}

async function toggleInFrame(tabId: number, frameId: number, srcUrl?: string) {
  const notes = await pageNotes();
  const message: VideoSubtitlesToggleMessage = {
    type: VIDEO_SUBTITLES_MESSAGE.toggle,
    notes,
    ...(srcUrl && { srcUrl }),
  };
  const reply = (await injectScript(tabId, frameId))
    ? await sendToFrame(tabId, frameId, message)
    : undefined;
  if (reply?.ok) return;
  const messages = getMessages(await storage.language.get()).pageTranslate;
  await showPageNote(tabId, messages.subtitles.noVideo, notes.theme, {
    tone: "error",
    durationMs: PAGE_TRANSLATE_TOAST_MS,
  });
}

export async function startVideoSubtitles(tabId: number) {
  const { scripting } = getBrowserApi();
  const results = await scripting
    .executeScript({
      target: { tabId, allFrames: true },
      func: hasWatchableVideo,
      args: [MIN_VIDEO_SIZE.width, MIN_VIDEO_SIZE.height],
    })
    .catch(() => []);
  const frames = results.filter((result) => result.result === true);
  if (!frames.length) return;
  const message: VideoSubtitlesStartAllMessage = {
    type: VIDEO_SUBTITLES_MESSAGE.startAll,
    notes: await pageNotes(),
  };
  await Promise.all(
    frames.map(async ({ frameId }) => {
      if (await injectScript(tabId, frameId))
        await sendToFrame(tabId, frameId, message);
    }),
  );
}

export async function stopVideoSubtitles(tabId: number) {
  const message: VideoSubtitlesStopAllMessage = {
    type: VIDEO_SUBTITLES_MESSAGE.stopAll,
  };
  await getBrowserApi()
    .tabs.sendMessage(tabId, message)
    .catch(() => undefined);
}

function hasWatchableVideo(width: number, height: number) {
  return [...document.getElementsByTagName("video")].some((video) => {
    const rect = video.getBoundingClientRect();
    return rect.width >= width && rect.height >= height;
  });
}

function injectScript(tabId: number, frameId: number) {
  return getBrowserApi()
    .scripting.executeScript({
      target: { tabId, frameIds: [frameId] },
      files: [PAGE_SCRIPT.videoSubtitles],
    })
    .then(
      () => true,
      () => false,
    );
}

function sendToFrame(tabId: number, frameId: number, message: unknown) {
  return getBrowserApi()
    .tabs.sendMessage(tabId, message, { frameId })
    .then(
      (reply: unknown) => reply as { ok?: boolean } | undefined,
      () => undefined,
    );
}

async function pageNotes(): Promise<VideoSubtitlesNotes> {
  const [preferences, language] = await Promise.all([
    storage.preferences.get(),
    storage.language.get(),
  ]);
  return {
    noCaptions: getMessages(language).pageTranslate.subtitles.noCaptions,
    liveOnly: getMessages(language).pageTranslate.subtitles.liveOnly,
    theme: pageToastTheme(preferences.colorScheme, preferences.accentColor),
  };
}

async function subtitlesConfig(): Promise<VideoSubtitlesConfig> {
  const preferences = await storage.preferences.get();
  const settings = normalizePageTranslateSettings(preferences.pageTranslate);
  return { always: settings.videoSubtitles, style: settings.subtitleStyle };
}
