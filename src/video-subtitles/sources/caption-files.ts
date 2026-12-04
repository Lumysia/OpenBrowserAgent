import type { Cue } from "../../shared/video-subtitles/cues";
import { CAPTION_URL } from "../../shared/video-subtitles/caption-filter";
import { parseCaptionFile } from "../../shared/video-subtitles/formats";
import {
  CAPTION_FILE_EVENT,
  VIDEO_SUBTITLES_MESSAGE,
} from "../../shared/video-subtitles/protocol";
import { getBrowserApi } from "../../shared/browser-api";

export type CaptionFile = {
  cues: Cue[];
  at: number;
};

const FETCHED_TYPES = new Set(["fetch", "xmlhttprequest", "track", "other"]);
const MAX_FETCHED_AGAIN = 4;

type Listener = (file: CaptionFile) => void;

let latest: CaptionFile | undefined;
const listeners = new Set<Listener>();
let listening = false;
let watching = false;
const seen = new Set<string>();

function accept(url: unknown, text: unknown, at: number) {
  if (typeof url === "string") seen.add(url);
  const parsed = parseCaptionFile(text);
  if (!parsed) return;
  if (latest && latest.at > at) return;
  latest = { cues: parsed.cues, at };
  for (const listener of listeners) listener(latest);
}

export function listenForCaptionFiles() {
  if (listening) return;
  listening = true;
  document.addEventListener(CAPTION_FILE_EVENT, (received) => {
    const detail = (received as CustomEvent<unknown>).detail;
    if (typeof detail !== "string") return;
    try {
      const { url, text } = JSON.parse(detail) as {
        url?: unknown;
        text?: unknown;
      };
      accept(url, text, performance.now());
    } catch {}
  });
}

export function watchCaptionFiles(listener: Listener) {
  listenForCaptionFiles();
  listeners.add(listener);
  if (latest) listener(latest);
  if (!watching) {
    watching = true;
    void getBrowserApi()
      .runtime.sendMessage({ type: VIDEO_SUBTITLES_MESSAGE.observe })
      .catch(() => undefined);
    new PerformanceObserver((list) =>
      fetchAgain(list.getEntries() as PerformanceResourceTiming[]),
    ).observe({ type: "resource", buffered: true });
  }
  return () => listeners.delete(listener);
}

function fetchAgain(entries: PerformanceResourceTiming[]) {
  const likely = entries
    .filter(
      (entry) =>
        FETCHED_TYPES.has(entry.initiatorType) &&
        CAPTION_URL.test(entry.name) &&
        !seen.has(entry.name),
    )
    .sort((a, b) => b.responseEnd - a.responseEnd)
    .slice(0, MAX_FETCHED_AGAIN);
  for (const entry of likely) {
    seen.add(entry.name);
    void fetch(entry.name, { credentials: "include" })
      .then((response) => (response.ok ? response.text() : undefined))
      .then((text) => accept(entry.name, text, entry.responseEnd))
      .catch(() => undefined);
  }
}
