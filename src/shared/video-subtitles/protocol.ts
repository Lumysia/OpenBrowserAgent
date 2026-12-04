import type { PageToastTheme } from "../page-toast";
import type { SubtitleStyle } from "./style";

export const VIDEO_SUBTITLES_MESSAGE = {
  toggle: "video-subtitles:toggle",
  startAll: "video-subtitles:start-all",
  stopAll: "video-subtitles:stop-all",
  config: "video-subtitles:config",
  observe: "video-subtitles:observe",
  state: "video-subtitles:state",
} as const;

export const VIDEO_SUBTITLES_ACTIVE_KEY = "oba.videoSubtitles.active";

export const CAPTION_FILE_EVENT = "oba-caption-file";

export type VideoSubtitlesNotes = {
  noCaptions: string;
  liveOnly: string;
  theme: PageToastTheme;
};

export type VideoSubtitlesToggleMessage = {
  type: typeof VIDEO_SUBTITLES_MESSAGE.toggle;
  srcUrl?: string;
  notes: VideoSubtitlesNotes;
};

export type VideoSubtitlesStartAllMessage = {
  type: typeof VIDEO_SUBTITLES_MESSAGE.startAll;
  notes: VideoSubtitlesNotes;
};

export type VideoSubtitlesStopAllMessage = {
  type: typeof VIDEO_SUBTITLES_MESSAGE.stopAll;
};

export type VideoSubtitlesConfig = {
  always: boolean;
  style: SubtitleStyle;
};

export const CAPTION_RESPONSE_MAX_CHARS = 5_000_000;

export const MIN_VIDEO_SIZE = { width: 160, height: 90 } as const;
