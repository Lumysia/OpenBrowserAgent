import { defineContentScript } from "wxt/utils/define-content-script";
import { installCaptionObserver } from "../src/video-subtitles/caption-observer";

export default defineContentScript({
  registration: "runtime",
  world: "MAIN",
  main: () => installCaptionObserver(window),
});
