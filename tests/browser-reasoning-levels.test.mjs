import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { clickElement, pressKey } from "./cdp-input.mjs";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { poll, settled } from "./chromium.mjs";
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

const TRIGGER = ".composer-model-trigger";
const ITEMS = ".reasoning-effort-popover .reasoning-effort-item";
const MENU = ".reasoning-effort-menu";

async function menu(panel) {
  await clickElement(panel, TRIGGER);
  await poll(() => panel.call((menu) => !!document.querySelector(menu), MENU));
  if (
    await panel.call(
      () => !!document.querySelector(".reasoning-effort-trigger"),
    )
  )
    await clickElement(panel, ".reasoning-effort-trigger");
  const found = await poll(() =>
    panel.call(
      ({ items, menu }) =>
        document.querySelector(menu)
          ? {
              items: [...document.querySelectorAll(items)].map((item) => ({
                title: item.querySelector("strong").textContent,
                checked: item.classList.contains("active"),
              })),
              note: document.querySelector(`${menu} .reasoning-effort-note`)
                ?.textContent,
            }
          : undefined,
      { items: ITEMS, menu: MENU },
    ),
  );
  await clickElement(panel, TRIGGER);
  await poll(() =>
    panel.call((selector) => !document.querySelector(selector), MENU),
  );
  return {
    titles: found.items.map((item) => item.title),
    checked: found.items.find((item) => item.checked)?.title,
    note: found.note,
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
      assert.equal(listed.note, undefined);

      await session.setPreferences({ selectedModelId: "unknown" });
      const unknown = await poll(async () => {
        const found = await menu(panel);
        return found.note ? found : undefined;
      });
      assert.deepEqual(unknown.titles, []);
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

const EFFORT = ".reasoning-effort-trigger";

async function pressEnter(panel) {
  const key = {
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
    text: "\r",
  };
  await panel.send("Input.dispatchKeyEvent", { ...key, type: "keyDown" });
  await panel.send("Input.dispatchKeyEvent", { ...key, type: "keyUp" });
}

function effortRow(panel) {
  return panel.call(
    ({ effort, items }) => {
      const trigger = document.querySelector(effort);
      if (!trigger) return undefined;
      return {
        expanded: trigger.getAttribute("aria-expanded"),
        text: trigger.textContent,
        top: trigger.getBoundingClientRect().top,
        items: document.querySelectorAll(items).length,
        focused: document.activeElement?.classList.contains(
          "reasoning-effort-item",
        ),
      };
    },
    { effort: EFFORT, items: ITEMS },
  );
}

test(
  "the effort levels stay folded until asked, open above their row without moving it, and take the keyboard",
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
      await clickElement(panel, TRIGGER);
      await poll(() => effortRow(panel));
      await settled(panel);
      const folded = await effortRow(panel);
      assert.equal(folded.expanded, "false");
      assert.equal(folded.items, 0);
      assert.match(folded.text, new RegExp(`· ${t.reasoningEffortMedium}`));

      await panel.call((effort) => {
        window.effortTops = [];
        const sample = () => {
          const trigger = document.querySelector(effort);
          if (!trigger || window.effortTops.length > 60) return;
          window.effortTops.push(trigger.getBoundingClientRect().top);
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, EFFORT);
      await clickElement(panel, EFFORT);
      await poll(() => panel.call(() => window.effortTops.length > 60));
      const open = await effortRow(panel);
      assert.equal(open.expanded, "true");
      assert.equal(open.items, 6);
      const tops = await panel.call(() => window.effortTops);
      assert.ok(
        Math.max(...tops) - Math.min(...tops) < 1,
        `effort row moved: ${tops.join(", ")}`,
      );
      assert.ok(
        await panel.call(
          () =>
            document
              .querySelector(".model-popover-content")
              .getBoundingClientRect().top >= 0,
        ),
      );

      await pressKey(panel, "Escape");
      await poll(async () => (await effortRow(panel)).items === 0);
      assert.ok(
        await panel.call(
          () => !!document.querySelector(".model-popover-content"),
        ),
      );
      await poll(() =>
        panel.call((effort) => document.activeElement?.matches(effort), EFFORT),
      );
      await settled(panel);
      await pressEnter(panel);
      await poll(async () => (await effortRow(panel)).focused);
      assert.equal(
        await panel.call(() => document.activeElement.textContent),
        t.reasoningEffortMedium,
      );
      await pressKey(panel, "ArrowDown");
      await poll(() =>
        panel.call(
          (label) => document.activeElement.textContent === label,
          t.reasoningEffortHigh,
        ),
      );
      await pressEnter(panel);
      await poll(() =>
        panel.call(() => !document.querySelector(".model-popover-content")),
      );
      await poll(() =>
        panel.call(
          ({ selector, label }) =>
            document.querySelector(selector).textContent.endsWith(`· ${label}`),
          { selector: TRIGGER, label: t.reasoningEffortHigh },
        ),
      );

      await clickElement(panel, TRIGGER);
      await poll(() => effortRow(panel));
      assert.equal((await effortRow(panel)).items, 0);
    } finally {
      await session.close();
    }
  },
);

test(
  "the menu picks up the levels the server lists once they arrive",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const reported = {
      id: "vendor/reported",
      reasoning_levels: ["low", "high"],
    };
    const session = await startExtension({
      handle: async (request, response) => {
        if (request.method !== "GET") return response.writeHead(404).end();
        await delay(2_000);
        response
          .writeHead(200, { "content-type": "application/json" })
          .end(JSON.stringify({ data: [reported] }));
      },
      storage: (baseUrl) => ({
        provider: {
          fixture: {
            id: "fixture",
            type: "openai",
            baseUrl: `${baseUrl}/v1`,
            models: [{ id: "reported", name: reported.id }],
          },
        },
        language: "en-US",
        preferences: {
          selectedModelId: "reported",
          reasoningEffort: "medium",
        },
      }),
    });
    try {
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await poll(() =>
        panel.call((selector) => !!document.querySelector(selector), TRIGGER),
      );
      assert.equal((await menu(panel)).note, t.reasoningEffortUnknown);

      const arrived = await poll(async () => {
        const found = await menu(panel);
        return found.titles.length === 3 ? found : undefined;
      });
      assert.deepEqual(arrived.titles, [
        t.reasoningEffortDefault,
        t.reasoningEffortLow,
        t.reasoningEffortHigh,
      ]);
      assert.equal(arrived.checked, t.reasoningEffortHigh);
    } finally {
      await session.close();
    }
  },
);
