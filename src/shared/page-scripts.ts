export const PAGE_SCRIPT = {
  pageAgent: "/page-agent.js",
  smartBar: "content-scripts/smart-bar.js",
  smartBarUi: "content-scripts/smart-bar-ui.js",
  pageTranslate: "content-scripts/page-translate.js",
  pageTranslateButton: "content-scripts/page-translate-button.js",
  videoSubtitles: "content-scripts/video-subtitles.js",
  captionObserver: "content-scripts/caption-observer.js",
  pageToast: "content-scripts/page-toast.js",
  elementSelector: "content-scripts/element-selector.js",
  teachRecorder: "content-scripts/teach-recorder.js",
} as const;

export const REGISTERED_SCRIPT_ID = {
  smartBar: "oba-smart-bar",
  videoSubtitles: "oba-video-subtitles",
  captionObserver: "oba-caption-observer",
  pageTranslateButton: "oba-page-translate-button",
} as const;

export const RETIRED_SCRIPT_IDS = ["oba-video-button"] as const;
