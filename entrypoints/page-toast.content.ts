import { defineContentScript } from "wxt/utils/define-content-script";
import { showPageToast } from "../src/page-toast";
import { PAGE_TOAST_GLOBAL } from "../src/shared/page-toast";

export default defineContentScript({
  registration: "runtime",
  noScriptStartedPostMessage: true,
  main() {
    (globalThis as Record<string, unknown>)[PAGE_TOAST_GLOBAL] = showPageToast;
  },
});
