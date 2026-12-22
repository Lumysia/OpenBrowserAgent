import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll, settled } from "./chromium.mjs";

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
      assert.equal(
        await panel.call(
          (selector) =>
            document.querySelector(selector).getAttribute("aria-label"),
          TRIGGER,
        ),
        `${t.modelAndEffort}: fixture-model-0`,
      );

      await clickElement(panel, TRIGGER);
      const fit = await poll(() =>
        panel.call(() => {
          const popover = document.querySelector(".model-popover-content");
          if (!popover?.querySelector(".reasoning-effort-trigger"))
            return undefined;
          const box = popover.getBoundingClientRect();
          return {
            top: box.top,
            bottom: box.bottom,
            height: window.innerHeight,
            overflow: popover.scrollHeight - popover.clientHeight,
            effortBottom: document
              .querySelector(".reasoning-effort-menu")
              .getBoundingClientRect().bottom,
          };
        }),
      );
      assert.ok(fit.top >= 0, JSON.stringify(fit));
      assert.ok(fit.bottom <= fit.height, JSON.stringify(fit));
      assert.ok(fit.effortBottom <= fit.height, JSON.stringify(fit));
      assert.ok(fit.overflow <= 0, JSON.stringify(fit));

      await clickElement(panel, ".reasoning-effort-trigger");
      await clickElement(panel, ".reasoning-effort-item", {
        text: t.reasoningEffortHigh,
      });
      await poll(async () => (await chip(panel)).endsWith("· High"));
      assert.equal(
        await panel.call(
          () => !!document.querySelector(".model-popover-content"),
        ),
        false,
      );
      const stored = await poll(async () => {
        const preferences = await session.options.call(
          (key) => chrome.storage.local.get(key).then((items) => items[key]),
          STORAGE_KEYS.preferences,
        );
        return preferences?.reasoningEffort === "high" && preferences;
      });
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

test(
  "a long model name shrinks before the effort does, in a narrow panel",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const long = "a-very-long-model-name-from-a-catalog-provider";
    const session = await startExtension({
      storage: (baseUrl) => ({
        provider: {
          fixture: {
            id: "fixture",
            type: "anthropic",
            baseUrl: `${baseUrl}/v1`,
            models: [
              { id: "long", name: long, thinkingLevels: ["low", "high"] },
            ],
          },
        },
        language: "de-DE",
        preferences: {
          selectedModelId: "long",
          reasoningEffort: "high",
        },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await panel.send("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 600,
        deviceScaleFactor: 1,
        mobile: false,
      });
      const measure = ({ trigger }) => {
        const chip = document.querySelector(trigger);
        const name = chip?.querySelector(".composer-model-name");
        const effort = chip?.querySelector(".composer-effort-name");
        const send = document.querySelector(".send-button");
        if (!name || !effort || !send || !effort.textContent) return null;
        return {
          chipRight: chip.getBoundingClientRect().right,
          sendLeft: send.getBoundingClientRect().left,
          nameCut: name.scrollWidth > name.clientWidth,
          effortCut: effort.scrollWidth > effort.clientWidth,
          effort: effort.textContent,
        };
      };
      await poll(() => panel.call(measure, { trigger: TRIGGER }));
      await settled(panel);
      const box = await panel.call(measure, { trigger: TRIGGER });
      assert.ok(box.chipRight <= box.sendLeft, JSON.stringify(box));
      assert.equal(box.nameCut, true, JSON.stringify(box));
      assert.equal(box.effortCut, false, JSON.stringify(box));
      assert.match(box.effort, /Hoch/);
    } finally {
      await session.close();
    }
  },
);
