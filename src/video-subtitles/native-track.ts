import { PRODUCT_NAME } from "../shared/config";
import type { OverlayContent } from "./overlay";

const own = new WeakSet<TextTrack>();
const tracks = new WeakMap<HTMLVideoElement, TextTrack>();

export function isOwnTrack(track: TextTrack) {
  return own.has(track);
}

export function createNativeTrack(video: HTMLVideoElement) {
  let track = tracks.get(video);
  let cue: VTTCue | undefined;
  let text = "";

  function ensure() {
    if (!track) {
      track = video.addTextTrack("subtitles", PRODUCT_NAME);
      own.add(track);
      tracks.set(video, track);
    }
    return track;
  }

  return {
    show(
      content: OverlayContent | undefined,
      until: number,
      showOriginal: boolean,
    ) {
      const covered =
        document.fullscreenElement === video ||
        document.pictureInPictureElement === video;
      if (!covered || !content?.original) {
        if (track) track.mode = "disabled";
        return;
      }
      const current = ensure();
      current.mode = "showing";
      const original = !showOriginal
        ? ""
        : content.words && content.said !== undefined
          ? content.words
              .slice(0, content.said)
              .map((word) => word.text)
              .join("")
              .trim()
          : content.original;
      const next = [original, content.translation].filter(Boolean).join("\n");
      const now = video.currentTime;
      const end = Math.max(until, now + 0.5);
      if (cue && cue.startTime <= now && cue.endTime > now) {
        if (next !== text) cue.text = text = next;
        if (cue.endTime < until) cue.endTime = end;
        return;
      }
      if (cue) current.removeCue(cue);
      text = next;
      cue = new VTTCue(now, end, next);
      current.addCue(cue);
    },
    dispose() {
      if (!track) return;
      if (cue) track.removeCue(cue);
      track.mode = "disabled";
      cue = undefined;
    },
  };
}
