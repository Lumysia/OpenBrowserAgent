import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const t = getMessages("en-US").sidepanel;
const TRIGGER = ".composer-model-trigger";

const MODELS = Array.from({ length: 12 }, (_, index) => ({
  id: `model-${index}`,
  name: `fixture-model-${index}`,
  thinkingLevels: ["low", "medium", "high"],
}));

const chip = (panel) =>
  panel.call(
    (selector) => document.querySelector(selector).textContent.trim(),
    TRIGGER,
  );

test(
  "one chip names the model and the effort, and its menu fits a short panel",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: (baseUrl) => ({
        provider: {
          fixture: {
            id: "fixture",
            type: "anthropic",
            baseUrl: `${baseUrl}/v1`,
            models: MODELS,
          },
        },
        language: "en-US",
        preferences: { selectedModelId: "model-0" },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await panel.send("Emulation.setDeviceMetricsOverride", {
        width: 360,
        height: 460,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await poll(() =>
        panel.call((selector) => !!document.querySelector(selector), TRIGGER),
      );
      assert.equal(await chip(panel), "fixture-model-0");

      await clickElement(panel, TRIGGER);
      const fit = await poll(() =>
        panel.call(() => {
          const menu = document.querySelector(".model-effort-menu");
          const popover = menu?.closest(".ui-popover-content");
          if (!popover) return undefined;
          const box = popover.getBoundingClientRect();
          return {
            top: box.top,
            bottom: box.bottom,
            height: window.innerHeight,
            effortBottom: document
              .querySelector(".reasoning-effort-menu")
              .getBoundingClientRect().bottom,
          };
        }),
      );
      assert.ok(fit.top >= 0, JSON.stringify(fit));
      assert.ok(fit.bottom <= fit.height, JSON.stringify(fit));
      assert.ok(fit.effortBottom <= fit.height, JSON.stringify(fit));

      await clickElement(panel, ".reasoning-effort-item", {
        text: t.reasoningEffortHigh,
      });
      await poll(async () => (await chip(panel)).endsWith("· High"));
      assert.equal(
        await panel.call(() => !!document.querySelector(".model-effort-menu")),
        false,
      );
      const stored = await session.options.call(
        (key) => chrome.storage.local.get(key).then((items) => items[key]),
        STORAGE_KEYS.preferences,
      );
      assert.equal(stored.reasoningEffort, "high");
      assert.equal(stored.selectedModelId, "model-0");

      await clickElement(panel, TRIGGER);
      await clickElement(panel, ".model-menu-item", {
        text: "fixture-model-3",
      });
      await poll(async () => (await chip(panel)).startsWith("fixture-model-3"));
      assert.match(await chip(panel), /· High$/);
    } finally {
      await session.close();
    }
  },
);
