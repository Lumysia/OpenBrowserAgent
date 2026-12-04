import { defineContentScript } from "wxt/utils/define-content-script";
import { installSmartBarTrigger } from "../src/smart-bar/trigger";

export default defineContentScript({
  registration: "runtime",
  noScriptStartedPostMessage: true,
  main: () => installSmartBarTrigger(),
});
