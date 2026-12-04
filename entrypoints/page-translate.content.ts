import { defineContentScript } from "wxt/utils/define-content-script";
import { installPageTranslate } from "../src/page-translate";

export default defineContentScript({
  registration: "runtime",
  noScriptStartedPostMessage: true,
  main: () => installPageTranslate(),
});
