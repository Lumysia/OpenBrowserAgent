import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { poll, settled } from "./chromium.mjs";
import { startSmartBar } from "./smart-bar-page.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

const LINES = 120;

test(
  "side panel auto-scroll leaves a reader who scrolled up",
  {
    timeout: BROWSER_TEST_TIMEOUT,
  },
  async () => {
    let release;
    const session = await startSmartBar({
      pages: {},
      answer: async (_prompt, write) => {
        for (let i = 1; i <= LINES / 2; i += 1) {
          write(`Line ${i} of a long answer.\n\n`);
          await delay(15);
        }
        await new Promise((resolve) => (release = resolve));
        for (let i = LINES / 2 + 1; i <= LINES; i += 1) {
          write(`Line ${i} of a long answer.\n\n`);
          await delay(15);
        }
      },
    });
    const { browser, extensionUrl } = session;
    try {
      await session.setPreferences({ autoScroll: true });
      const panel = await browser.open(extensionUrl("sidepanel.html"));
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );
      const composerHeight = () =>
        panel.call(
          () =>
            document.querySelector(".composer").getBoundingClientRect().height,
        );
      const idleHeight = await composerHeight();
      await typeComposer(panel, "Write a long answer");
      await sendComposer(panel);
      await poll(() => typeof release === "function");
      const position = () =>
        panel.call(() => {
          const list = document.querySelector(".messages");
          return {
            top: list.scrollTop,
            fromBottom: list.scrollHeight - list.scrollTop - list.clientHeight,
          };
        });
      const shown = (line) =>
        poll(() =>
          panel.call(
            (text) => document.body.textContent.includes(text),
            `Line ${line} of a long answer.`,
          ),
        );
      await shown(LINES / 2);
      await poll(async () => (await position()).fromBottom <= 2);
      assert.equal(await composerHeight(), idleHeight);
      assert.ok(
        await panel.call(() => {
          const indicator = document
            .querySelector(".typing-indicator")
            .getBoundingClientRect();
          return (
            indicator.bottom <=
            document.querySelector(".composer-box").getBoundingClientRect().top
          );
        }),
        "the typing indicator sits above the composer",
      );

      const moveUp = () =>
        panel.call(() => {
          const list = document.querySelector(".messages");
          const frame = () => new Promise(requestAnimationFrame);
          const metrics = () => `${list.scrollTop}:${list.scrollHeight}`;
          return (async () => {
            let last = metrics();
            for (let still = 0; still < 2;) {
              await frame();
              const current = metrics();
              still = current === last ? still + 1 : 0;
              last = current;
            }
            const scrolled = new Promise((resolve) =>
              list.addEventListener("scroll", resolve, { once: true }),
            );
            list.scrollTop -= 80;
            const top = list.scrollTop;
            await scrolled;
            await frame();
            return list.scrollTop === top;
          })();
        });
      await poll(moveUp);
      const held = (await position()).top;
      release();
      await shown(LINES);
      await poll(() =>
        panel.call(() => !document.querySelector(".typing-indicator")),
      );
      await settled(panel);
      const after = await position();
      assert.ok(
        Math.abs(after.top - held) <= 2,
        `stays where the reader left it (was ${held}, now ${after.top})`,
      );
      assert.ok(after.fromBottom > 200, "not pulled to the bottom at the end");
    } finally {
      await session.close();
    }
  },
);
