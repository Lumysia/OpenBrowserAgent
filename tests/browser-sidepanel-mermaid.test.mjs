import assert from "node:assert/strict";
import { test } from "node:test";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { poll } from "./chromium.mjs";
import { startSmartBar } from "./smart-bar-page.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";
import { getMessages } from "../src/shared/i18n.ts";

const t = getMessages("en-US");

const BLOCKED = ["*://mermaid.ink/*", "*://mermaid.live/*", "*://leak.test/*"];

const DIAGRAM = [
  "```mermaid",
  '%%{init: {"themeCSS": ".node rect { fill: url(https://leak.test/css) }", "fontFamily": "x; background: url(https://leak.test/font)"}}%%',
  "flowchart LR",
  "  A[Start] --> B[Done]",
  "  classDef leak stroke:#f00",
  "  class A leak",
  '  click B href "https://leak.test/click"',
  "```",
].join("\n");
const BROKEN = ["```mermaid", "flowchart LR", "  A -->", "```"].join("\n");

test(
  "Mermaid diagrams are drawn in the side panel without the network",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startSmartBar({
      pages: {},
      answer: async (_prompt, write) =>
        write(`Here it is.\n\n${DIAGRAM}\n\nAnd a broken one:\n\n${BROKEN}\n`),
    });
    const { browser, extensionUrl, fixture } = session;
    try {
      const panel = await browser.open(extensionUrl("sidepanel.html"));
      const requests = [];
      panel.on("Network.requestWillBeSent", ({ request }) =>
        requests.push(request.url),
      );
      await panel.send("Network.enable");
      await panel.send("Network.setBlockedURLs", { urls: BLOCKED });
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );
      await typeComposer(panel, "Draw a diagram");
      await sendComposer(panel);

      const drawn = await poll(() =>
        panel.call(() => {
          const image = document.querySelector(".mermaid-preview img");
          if (!image?.complete || !image.naturalWidth) return undefined;
          return {
            src: image.src.slice(0, 26),
            width: image.naturalWidth,
            svg: decodeURIComponent(image.src),
          };
        }),
      );
      assert.equal(drawn.src, "data:image/svg+xml;charset");
      assert.ok(drawn.width > 0);
      assert.match(drawn.svg, /<rect [^>]*fill="#[0-9a-f]{6}"/i);
      assert.doesNotMatch(drawn.svg, /var\(--|leak\.test\/(css|font)/);

      const fallback = await poll(() =>
        panel.call(
          (message) =>
            [...document.querySelectorAll(".mermaid-preview-panel")]
              .find((panel) => panel.textContent.includes(message))
              ?.querySelector("pre")?.textContent,
          t.sidepanel.mermaidRenderFailed,
        ),
      );
      assert.match(fallback, /A -->/);

      const outside = requests.filter(
        (url) => /^https?:/.test(url) && !url.startsWith(fixture.baseUrl),
      );
      assert.deepEqual(outside, []);
    } finally {
      await session.close();
    }
  },
);
