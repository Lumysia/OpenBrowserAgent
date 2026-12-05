import assert from "node:assert/strict";
import { test } from "node:test";
import { clickElement } from "./cdp-input.mjs";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { poll } from "./chromium.mjs";
import { getMessages } from "../src/shared/i18n.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";

const t = getMessages("en-US").sidepanel;

const MODELS = [
  { id: "listed", name: "claude-sonnet-5-5" },
  { id: "unknown", name: "fixture-unknown" },
  {
    id: "declared",
    name: "fixture-declared",
    thinkingLevels: ["low", "high"],
  },
];

const TRIGGER = ".composer-reasoning-trigger";
const ITEMS = ".reasoning-effort-menu .action-list-item:not(.muted)";

async function menu(panel) {
  await clickElement(panel, TRIGGER);
  const items = await poll(() =>
    panel.call((selector) => {
      const found = [...document.querySelectorAll(selector)];
      return found.length
        ? found.map((item) => ({
            title: item.querySelector("strong").textContent,
            checked: item.classList.contains("active"),
          }))
        : undefined;
    }, ITEMS),
  );
  const note = await panel.call(
    () =>
      document.querySelector(".reasoning-effort-menu .muted small").textContent,
  );
  await clickElement(panel, TRIGGER);
  await poll(() =>
    panel.call((selector) => !document.querySelector(selector), ITEMS),
  );
  return {
    titles: items.map((item) => item.title),
    checked: items.find((item) => item.checked)?.title,
    note,
  };
}

test(
  "the reasoning menu lists the levels the selected model supports and keeps the stored choice",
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
        preferences: { selectedModelId: "listed", reasoningEffort: "medium" },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await poll(() =>
        panel.call((selector) => !!document.querySelector(selector), TRIGGER),
      );

      const listed = await menu(panel);
      assert.deepEqual(listed.titles, [
        t.reasoningEffortDefault,
        t.reasoningEffortLow,
        t.reasoningEffortMedium,
        t.reasoningEffortHigh,
        t.reasoningEffortXhigh,
        t.reasoningEffortMax,
      ]);
      assert.equal(listed.checked, t.reasoningEffortMedium);
      assert.equal(listed.note, t.reasoningEffortDescription);

      await session.setPreferences({ selectedModelId: "unknown" });
      const unknown = await poll(async () => {
        const found = await menu(panel);
        return found.titles.length === 1 ? found : undefined;
      });
      assert.deepEqual(unknown.titles, [t.reasoningEffortDefault]);
      assert.equal(unknown.checked, t.reasoningEffortDefault);
      assert.equal(unknown.note, t.reasoningEffortUnknown);

      await session.setPreferences({ selectedModelId: "declared" });
      const declared = await poll(async () => {
        const found = await menu(panel);
        return found.titles.length === 3 ? found : undefined;
      });
      assert.deepEqual(declared.titles, [
        t.reasoningEffortDefault,
        t.reasoningEffortLow,
        t.reasoningEffortHigh,
      ]);
      assert.equal(declared.checked, t.reasoningEffortHigh);

      const stored = await session.options.call(
        (key) => chrome.storage.local.get(key).then((items) => items[key]),
        STORAGE_KEYS.preferences,
      );
      assert.equal(stored.reasoningEffort, "medium");
    } finally {
      await session.close();
    }
  },
);
