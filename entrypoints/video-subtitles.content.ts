import { defineContentScript } from "wxt/utils/define-content-script";
import { installVideoSubtitles } from "../src/video-subtitles";

export default defineContentScript({
  registration: "runtime",
  noScriptStartedPostMessage: true,
  main: () => installVideoSubtitles(),
});
