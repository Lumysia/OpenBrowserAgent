import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { configureComposer, submitComposer } from "./browser-composer.mjs";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { poll } from "./chromium.mjs";
import { pieces, streamText } from "./provider-fixtures.ts";

const t = getMessages("en-US");
const ANSWER = Array.from(
  { length: 24 },
  (_, index) => `Sentence ${index + 1} of a reply that streams for a while.`,
).join(" ");
const SETTLED_FRAMES = 30;

test(
  "a finished answer has one footer row with copy, branch, run info and the model, and it appears without moving",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      handle: (request, response) =>
        request.url.includes("/chat/completions")
          ? streamText(response, pieces(ANSWER, 24), { delayMs: 40 })
          : response.writeHead(404).end(),
    });
    try {
      const page = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await configureComposer(page, {
        provider: "openai",
        model: "fixture",
        baseUrl: `${session.fixture.baseUrl}/v1`,
        apiKey: "",
      });
      await page.call(() => {
        window.footerSamples = [];
        const sample = () => {
          const message = [...document.querySelectorAll(".message")].at(-1);
          const footers = message
            ? [...message.querySelectorAll(".assistant-actions")]
            : [];
          window.footerSamples.push({
            assistant: !!message?.querySelector(".assistant-text"),
            footers: footers.length,
            top: footers[0]?.offsetTop ?? null,
          });
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await submitComposer(page, "Write a long reply");
      await poll(
        () =>
          page.call(
            (frames) =>
              window.footerSamples.filter((item) => item.footers).length >=
              frames,
            SETTLED_FRAMES,
          ),
        30000,
      );

      const footer = await page.call(
        (labels) => {
          const message = [...document.querySelectorAll(".message")].at(-1);
          const rows = message.querySelectorAll(".assistant-actions");
          const row = rows[0];
          return {
            rows: rows.length,
            copy: !!row.querySelector(`[aria-label="${labels.copy}"]`),
            fork: !!row.querySelector(`[aria-label="${labels.fork}"]`),
            runInfo: !!row.querySelector(`[aria-label="${labels.runInfo}"]`),
            meta: !!row.querySelector(".assistant-model-meta"),
          };
        },
        {
          copy: t.common.copy,
          fork: t.sidepanel.forkChat,
          runInfo: t.sidepanel.runInfo.title,
        },
      );
      assert.deepEqual(footer, {
        rows: 1,
        copy: true,
        fork: true,
        runInfo: true,
        meta: true,
      });

      const samples = await page.call(() => window.footerSamples);
      const shown = samples.filter((item) => item.footers);
      assert.ok(samples.some((item) => item.assistant && !item.footers));
      assert.ok(shown.every((item) => item.footers === 1));
      assert.ok(
        shown.every((item) => Math.abs(item.top - shown[0].top) < 0.5),
        `footer moved: ${shown.map((item) => item.top).join(", ")}`,
      );
    } finally {
      await session.close();
    }
  },
);
