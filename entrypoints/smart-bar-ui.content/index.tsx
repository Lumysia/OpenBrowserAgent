import { createRoot } from "react-dom/client";
import { defineContentScript } from "wxt/utils/define-content-script";
import {
  getSmartBarUi,
  setSmartBarUi,
  type SmartBarUi,
} from "../../src/smart-bar/bridge";
import { markOwnUi } from "../../src/shared/page-ui";
import type { SelectionSnapshot } from "../../src/smart-bar/selection";
import { SmartBarApp } from "../../src/smart-bar/ui/smart-bar-app";
import { createSmartBarStore } from "../../src/smart-bar/ui/store";
import smartBarCss from "../../src/smart-bar/ui/smart-bar.css?inline";
import { pageShadowCss } from "../../src/ui/page-shadow";
import baseCss from "../../src/ui/styles/base.css?inline";
import componentsCss from "../../src/ui/styles/components.css?inline";
import overlaysCss from "../../src/ui/styles/overlays.css?inline";

const CSS = pageShadowCss(
  "smart-bar-theme",
  [baseCss],
  [componentsCss, overlaysCss, smartBarCss],
);

export default defineContentScript({
  registration: "runtime",
  cssInjectionMode: "manual",
  noScriptStartedPostMessage: true,
  main() {
    if (getSmartBarUi()) return;
    const { host, container } = createHost();
    const store = createSmartBarStore(host);
    createRoot(container).render(<SmartBarApp store={store} />);
    setSmartBarUi({
      ...store.ui,
      show(snapshot, config, reason, action) {
        placeHost(host, snapshot);
        store.ui.show(snapshot, config, reason, action);
      },
    } satisfies SmartBarUi);
  },
});

function createHost() {
  const host = document.createElement("div");
  markOwnUi(host);
  const shadow = host.attachShadow({ mode: "closed" });
  const html = document.createElement("html");
  const head = document.createElement("head");
  const container = document.createElement("body");
  const style = document.createElement("style");
  style.textContent = CSS;
  head.append(style);
  html.append(head, container);
  shadow.append(html);
  document.documentElement.append(host);
  return { host, container };
}

function placeHost(host: HTMLElement, snapshot: SelectionSnapshot) {
  const { target } = snapshot;
  const node =
    target.kind === "control"
      ? target.element
      : target.range.commonAncestorContainer;
  const element = node instanceof Element ? node : node.parentElement;
  const dialog = element?.closest("dialog");
  const parent =
    dialog?.open && dialog.matches(":modal")
      ? dialog
      : document.documentElement;
  if (host.parentNode !== parent) parent.append(host);
}
