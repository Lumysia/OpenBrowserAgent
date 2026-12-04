import { getBrowserApi } from "../shared/browser-api";
import {
  claimPageScript,
  isExtensionContextValid,
} from "../shared/extension-context";
import { STORAGE_KEYS } from "../shared/storage-keys";
import {
  MIN_VIDEO_SIZE,
  VIDEO_SUBTITLES_ACTIVE_KEY,
  VIDEO_SUBTITLES_MESSAGE,
  type VideoSubtitlesConfig,
  type VideoSubtitlesNotes,
  type VideoSubtitlesStartAllMessage,
  type VideoSubtitlesToggleMessage,
} from "../shared/video-subtitles/protocol";
import {
  DEFAULT_SUBTITLE_STYLE,
  normalizeSubtitleStyle,
} from "../shared/video-subtitles/style";
import { listenForCaptionFiles } from "./sources/caption-files";
import { createTranslator, type SubtitleTranslator } from "./translator";
import { startVideoSession, type VideoSession } from "./video-session";

const INSTALLED = Symbol.for("oba.videoSubtitles");
const ACTIVE = Symbol.for(VIDEO_SUBTITLES_ACTIVE_KEY);
const VIDEO_EVENTS = ["loadedmetadata", "play", "playing", "resize"];
const REMOVED_CHECK_MS = 2_000;

type Origin = "always" | "page" | "menu";
type Started = { session: VideoSession; origin: Origin };

function isWaiting(started: Started | undefined) {
  return started?.origin === "always" && !started.session.found;
}

export function installVideoSubtitles() {
  const scope = globalThis as { [INSTALLED]?: boolean };
  if (scope[INSTALLED]) return;
  scope[INSTALLED] = true;

  const sessions = new Map<HTMLVideoElement, Started>();
  const declined = new WeakSet<HTMLVideoElement>();
  const noted = new WeakSet<HTMLVideoElement>();
  let translator: SubtitleTranslator | undefined;
  let configured: Promise<boolean> | undefined;
  let style = DEFAULT_SUBTITLE_STYLE;
  let halted = false;
  let pointed: WeakRef<HTMLVideoElement> | undefined;
  let removedTimer: number | undefined;

  function announce() {
    const scope = globalThis as { [ACTIVE]?: boolean };
    const active = sessions.size > 0;
    if (!!scope[ACTIVE] === active) return;
    scope[ACTIVE] = active;
    void send({ type: VIDEO_SUBTITLES_MESSAGE.state });
  }

  function start(
    video: HTMLVideoElement,
    origin: Origin,
    notes?: VideoSubtitlesNotes,
  ) {
    const started = sessions.get(video);
    if (started && (origin === "always" || !isWaiting(started))) return;
    started?.session.stop();
    translator ??= createTranslator({
      onChange: () => sessions.forEach(({ session }) => session.refresh()),
      onFatal: () => {
        halted = true;
        stopAll();
      },
    });
    const note = notes && !noted.has(video) ? notes : undefined;
    if (note) noted.add(video);
    sessions.set(video, {
      session: startVideoSession(video, translator, {
        notes: note,
        pageText: origin !== "always",
        style,
      }),
      origin,
    });
    announce();
    void config();
    removedTimer ??= window.setInterval(() => {
      for (const video of sessions.keys()) if (!video.isConnected) stop(video);
    }, REMOVED_CHECK_MS);
  }

  function stop(video: HTMLVideoElement) {
    sessions.get(video)?.session.stop();
    sessions.delete(video);
    announce();
    if (sessions.size) return;
    translator?.stop();
    translator = undefined;
    clearInterval(removedTimer);
    removedTimer = undefined;
  }

  function stopAll(which: (origin: Origin) => boolean = () => true) {
    for (const [video, { origin }] of [...sessions])
      if (which(origin)) stop(video);
  }

  function toggle(message: VideoSubtitlesToggleMessage) {
    const video = pickVideo(message.srcUrl, pointed?.deref());
    if (!video) return false;
    const started = sessions.get(video);
    if (started && !isWaiting(started)) {
      declined.add(video);
      stop(video);
    } else {
      declined.delete(video);
      start(video, "menu", message.notes);
    }
    return true;
  }

  function config() {
    configured ??= send<VideoSubtitlesConfig>({
      type: VIDEO_SUBTITLES_MESSAGE.config,
    }).then((reply) => {
      if (reply) {
        style = normalizeSubtitleStyle(reply.style);
        for (const { session } of sessions.values()) session.setStyle(style);
      }
      return reply?.always === true;
    });
    return configured;
  }

  function startAlways(videos: Iterable<HTMLVideoElement>) {
    const wanted = [...videos].filter(
      (video) => !sessions.has(video) && !declined.has(video),
    );
    if (halted || !wanted.some(isWatchable)) return;
    void config().then((on) => {
      if (!on || halted) return;
      for (const video of wanted)
        if (video.isConnected && isWatchable(video)) start(video, "always");
    });
  }

  claimPageScript("video-subtitles", () => stopAll());
  listenForCaptionFiles();
  for (const type of VIDEO_EVENTS)
    document.addEventListener(
      type,
      (event) => {
        if (event.target instanceof HTMLVideoElement)
          startAlways([event.target]);
      },
      { capture: true, passive: true },
    );
  const scan = () => startAlways(document.getElementsByTagName("video"));
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", scan, { once: true });
  else scan();

  document.addEventListener(
    "contextmenu",
    (event) => {
      if (!event.isTrusted) return;
      const video = videoAt(event.clientX, event.clientY);
      if (video) pointed = new WeakRef(video);
    },
    { capture: true, passive: true },
  );

  getBrowserApi().storage.onChanged.addListener((changes) => {
    if (!configured || !changes[STORAGE_KEYS.preferences]) return;
    configured = undefined;
    void config().then((on) => {
      if (on) scan();
      else stopAll((origin) => origin === "always");
    });
  });

  getBrowserApi().runtime.onMessage.addListener(
    (message, _sender, sendResponse) => {
      const type = (message as { type?: string } | undefined)?.type;
      if (type === VIDEO_SUBTITLES_MESSAGE.toggle)
        sendResponse({ ok: toggle(message as VideoSubtitlesToggleMessage) });
      else if (type === VIDEO_SUBTITLES_MESSAGE.startAll) {
        const videos = [...document.getElementsByTagName("video")].filter(
          isWatchable,
        );
        const { notes } = message as VideoSubtitlesStartAllMessage;
        for (const video of videos) start(video, "page", notes);
        sendResponse({ ok: videos.length > 0 });
      } else if (type === VIDEO_SUBTITLES_MESSAGE.stopAll) {
        stopAll((origin) => origin !== "always");
        sendResponse({ ok: true });
      }
      return false;
    },
  );
}

function send<T>(message: { type: string }) {
  if (!isExtensionContextValid()) return Promise.resolve(undefined);
  return getBrowserApi()
    .runtime.sendMessage(message)
    .then(
      (reply: unknown) => reply as T | undefined,
      () => undefined,
    );
}

function isWatchable(video: HTMLVideoElement) {
  const rect = video.getBoundingClientRect();
  return (
    rect.width >= MIN_VIDEO_SIZE.width && rect.height >= MIN_VIDEO_SIZE.height
  );
}

function videoAt(x: number, y: number) {
  for (const video of document.getElementsByTagName("video")) {
    const rect = video.getBoundingClientRect();
    if (
      isWatchable(video) &&
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom
    )
      return video;
  }
  return undefined;
}

function pickVideo(
  srcUrl: string | undefined,
  pointed: HTMLVideoElement | undefined,
) {
  const videos = [...document.getElementsByTagName("video")];
  if (srcUrl) {
    const match = videos.find(
      (video) => video.currentSrc === srcUrl || video.src === srcUrl,
    );
    if (match) return match;
  }
  if (pointed?.isConnected) return pointed;
  const area = (video: HTMLVideoElement) => {
    const rect = video.getBoundingClientRect();
    return rect.width * rect.height;
  };
  const watchable = videos
    .filter(isWatchable)
    .sort((a, b) => area(b) - area(a));
  return watchable.find((video) => !video.paused) ?? watchable[0];
}
