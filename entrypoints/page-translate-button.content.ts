import { defineContentScript } from "wxt/utils/define-content-script";
import { installPageButton } from "../src/page-translate-button";

export default defineContentScript({
  registration: "runtime",
  noScriptStartedPostMessage: true,
  main: () => installPageButton(),
});
