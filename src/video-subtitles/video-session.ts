import type { Cue } from "../shared/video-subtitles/cues";
import {
  linesInWindow,
  lineAt,
  wordsSaid,
} from "../shared/video-subtitles/schedule";
import {
  segmentCues,
  type SubtitleLine,
} from "../shared/video-subtitles/segment";
import { createNativeTrack } from "./native-track";
import { createOverlay, type OverlayContent } from "./overlay";
import { createPlayerCaptions } from "./player-captions";
import { watchCaptionFiles, type CaptionFile } from "./sources/caption-files";
import { watchDomCaptions } from "./sources/dom-captions";
import { createTextTrackSource } from "./sources/text-track";
import type { VideoSubtitlesNotes } from "../shared/video-subtitles/protocol";
import type { SubtitleStyle } from "../shared/video-subtitles/style";
import { showToast } from "../page-translate/toast";
import type { SubtitleTranslator, WantedLine } from "./translator";

const CONTEXT_LINES = 2;
const RESCHEDULE_SECONDS = 5;
const DURATION_SLACK_SECONDS = 5;
const LIVE_LINE_SECONDS = 4;
const NO_CAPTIONS_MS = 8_000;

export type VideoSession = ReturnType<typeof startVideoSession>;

export function startVideoSession(
  video: HTMLVideoElement,
  translator: SubtitleTranslator,
  {
    notes,
    pageText,
    style: initialStyle,
  }: {
    notes?: VideoSubtitlesNotes;
    pageText: boolean;
    style: SubtitleStyle;
  },
) {
  const owner = {};
  let style = initialStyle;
  const overlay = createOverlay(video, style);
  const native = createNativeTrack(video);
  const playerCaptions = createPlayerCaptions(video);
  let file: CaptionFile | undefined;
  let loadedAt = -Infinity;
  let cueSource: Cue[] | undefined;
  let lines: SubtitleLine[] = [];
  let scheduledAt: number | undefined;
  let liveText = "";
  const liveLines: string[] = [];
  let frame: number | undefined;

  const track = createTextTrackSource(video, () => refreshLines());
  const dom = pageText
    ? watchDomCaptions(video, {
        onText(text) {
          liveText = text;
          update();
        },
        onLine(text, language) {
          liveLines.push(text);
          if (liveLines.length > CONTEXT_LINES + 1) liveLines.shift();
          if (!cueSource)
            translator.want(owner, [
              {
                text,
                before: liveLines.slice(0, -1).join(" ") || undefined,
                language,
              },
            ]);
        },
      })
    : undefined;
  const stopFiles = watchCaptionFiles((next) => {
    if (next.at < loadedAt || !fits(next.cues)) return;
    file = next;
    refreshLines();
  });

  function fits(cues: Cue[]) {
    const duration = video.duration;
    return (
      !Number.isFinite(duration) ||
      !cues.length ||
      cues[0]!.start <= duration + DURATION_SLACK_SECONDS
    );
  }

  function refreshLines() {
    const next = track.available ? track.cues : file?.cues;
    if (next === cueSource) return;
    cueSource = next;
    lines = next ? segmentCues(next) : [];
    playerCaptions.follow(next);
    scheduledAt = undefined;
    update();
  }

  function hasLines() {
    return !!cueSource || !!dom?.found || !!liveText;
  }

  function cueLanguage() {
    return cueSource && cueSource === track.cues ? track.language : undefined;
  }

  function schedule(time: number) {
    if (
      scheduledAt !== undefined &&
      Math.abs(time - scheduledAt) < RESCHEDULE_SECONDS
    )
      return;
    scheduledAt = time;
    const indexes = new Map(lines.map((line, index) => [line, index]));
    const language = cueLanguage();
    const wanted: WantedLine[] = linesInWindow(lines, time).map((line) => {
      const index = indexes.get(line)!;
      const before = lines
        .slice(Math.max(0, index - CONTEXT_LINES), index)
        .map((previous) => previous.text)
        .join(" ");
      return {
        text: line.text,
        ...(before && { before }),
        ...(language && { language }),
      };
    });
    translator.want(owner, wanted);
  }

  function contentFor(text: string): OverlayContent {
    const { translation, partial, pending } = translator.lookup(text);
    return {
      original: text,
      translation: translation ?? partial,
      pending: !translation && pending,
    };
  }

  function render() {
    const time = video.currentTime;
    let content: OverlayContent | undefined;
    let until = time + LIVE_LINE_SECONDS;
    if (cueSource) {
      const line = lineAt(lines, time);
      if (line) {
        content = {
          ...contentFor(line.text),
          words: line.words,
          said: wordsSaid(line, time),
        };
        until = line.end;
      }
    } else if (liveText) content = contentFor(liveText);
    overlay.show(content, translator.language);
    native.show(content, until, style.showOriginal);
  }

  function update() {
    if (cueSource) schedule(video.currentTime);
    render();
    if (!video.paused) play();
  }

  function loop() {
    frame = undefined;
    update();
  }
  function play() {
    if (frame === undefined && hasLines()) frame = requestAnimationFrame(loop);
  }
  const seeked = () => {
    scheduledAt = undefined;
    update();
  };
  const reloaded = () => {
    loadedAt = performance.now();
    file = undefined;
    liveLines.length = 0;
    refreshLines();
  };
  const events: Array<[EventTarget, string, () => void]> = [
    [video, "play", play],
    [video, "seeked", seeked],
    [video, "seeking", seeked],
    [video, "pause", update],
    [video, "emptied", reloaded],
    [document, "fullscreenchange", update],
    [video, "enterpictureinpicture", update],
    [video, "leavepictureinpicture", update],
  ];
  for (const [target, type, listener] of events)
    target.addEventListener(type, listener, { passive: true, capture: true });
  refreshLines();
  const noteTimer = window.setTimeout(() => {
    if (cueSource || !notes) return;
    showToast(
      dom?.found || liveText ? notes.liveOnly : notes.noCaptions,
      notes.theme,
    );
  }, NO_CAPTIONS_MS);

  return {
    video,
    get found() {
      return hasLines();
    },
    refresh: render,
    setStyle(next: SubtitleStyle) {
      style = next;
      overlay.setStyle(next);
      render();
    },
    stop() {
      for (const [target, type, listener] of events)
        target.removeEventListener(type, listener, { capture: true });
      if (frame !== undefined) cancelAnimationFrame(frame);
      clearTimeout(noteTimer);
      stopFiles();
      track.dispose();
      dom?.dispose();
      playerCaptions.dispose();
      native.dispose();
      overlay.dispose();
      translator.forget(owner);
    },
  };
}
