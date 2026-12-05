import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  servePages,
  startExtension,
} from "./browser-harness.mjs";
import { clickElement, pressKey, typeText } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const PAGES = {
  "/alpha": "<title>Alpha prices</title><p>Alpha</p>",
  "/beta": "<title>Beta notes</title><p>Beta</p>",
  "/gamma": "<title>Gamma plans</title><p>Gamma</p>",
};
const COMPOSER = ".composer-box textarea";
const OPTIONS = "#mention-tab-picker [role=option]";

const titles = (panel) =>
  panel.call(
    (selector) =>
      [...document.querySelectorAll(selector)].map(
        (item) => item.querySelector("strong").textContent,
      ),
    OPTIONS,
  );
const state = (panel) =>
  panel.call((selector) => {
    const field = document.querySelector(selector);
    return {
      value: field.value,
      caret: field.selectionStart,
      combobox: field.getAttribute("aria-expanded"),
    };
  }, COMPOSER);
const cards = (panel) =>
  panel.call(() =>
    [...document.querySelectorAll(".context-card")].map((card) =>
      card.textContent.trim(),
    ),
  );
const active = (panel) =>
  panel.call(
    (selector) =>
      document
        .querySelector(`${selector}[aria-selected=true]`)
        ?.querySelector("strong").textContent,
    OPTIONS,
  );
const watchOptions = (panel) =>
  panel.call((selector) => {
    window.mostOptions = 0;
    new MutationObserver(() => {
      window.mostOptions = Math.max(
        window.mostOptions,
        document.querySelectorAll(selector).length,
      );
    }).observe(document.body, { childList: true, subtree: true });
  }, OPTIONS);

async function openPanel(session) {
  const panel = await session.browser.open(
    session.extensionUrl("sidepanel.html"),
  );
  await poll(() => panel.call((s) => !!document.querySelector(s), COMPOSER));
  return panel;
}

const startSession = () =>
  startExtension({
    handle: (request, response) => servePages(PAGES, request, response),
    storage: (baseUrl) => ({
      language: "en-US",
      provider: { fixture: fixtureProvider(baseUrl) },
      preferences: {
        selectedModelId: "fixture:fixture",
        selectedAgentId: "browse-agent",
      },
    }),
  });

test(
  "@ lists the open tabs, narrows as you type, and Enter leaves the mention in the text and the tab as context",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startSession();
    try {
      for (const path of Object.keys(PAGES))
        await session.browser.open(session.url(path));
      const panel = await openPanel(session);

      await typeText(panel, "compare @", COMPOSER);
      const all = await poll(async () => {
        const found = await titles(panel);
        return found.length >= 3 ? found : undefined;
      });
      for (const title of ["Alpha prices", "Beta notes", "Gamma plans"])
        assert.ok(all.includes(title), title);
      assert.equal((await state(panel)).combobox, "true");

      await typeText(panel, "be", COMPOSER);
      await poll(async () => (await titles(panel)).join() === "Beta notes");
      assert.equal((await state(panel)).value, "compare @be");

      await pressKey(panel, "Enter");
      await poll(
        async () => (await state(panel)).value === "compare @Beta notes ",
      );
      assert.deepEqual(await titles(panel), []);
      const attached = await poll(async () => {
        const found = await cards(panel);
        return found.length ? found : undefined;
      });
      assert.match(attached.join("\n"), /Beta notes/);
      assert.doesNotMatch(attached.join("\n"), /Alpha prices/);
    } finally {
      await session.close();
    }
  },
);

test(
  "the arrow keys move through the list, Tab and a click pick, and a pick in the middle of the text keeps the caret there",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startSession();
    try {
      for (const path of Object.keys(PAGES))
        await session.browser.open(session.url(path));
      const panel = await openPanel(session);

      await typeText(panel, "x @", COMPOSER);
      await poll(async () => (await titles(panel)).length >= 3);
      const first = await active(panel);
      await pressKey(panel, "ArrowDown");
      await poll(async () => (await active(panel)) !== first);
      const second = await active(panel);
      await pressKey(panel, "ArrowUp");
      await poll(async () => (await active(panel)) === first);
      await pressKey(panel, "ArrowDown");
      await poll(async () => (await active(panel)) === second);
      await pressKey(panel, "Tab");
      await poll(async () => (await state(panel)).value === `x @${second} `);

      await panel.call((selector) => {
        const field = document.querySelector(selector);
        field.setRangeText(" tail", field.value.length, field.value.length);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.setSelectionRange(2, 2);
        field.dispatchEvent(new Event("select", { bubbles: true }));
      }, COMPOSER);
      await typeText(panel, "@gam", COMPOSER);
      await poll(async () => (await titles(panel)).join() === "Gamma plans");
      await clickElement(panel, OPTIONS);
      await poll(async () => {
        const { value } = await state(panel);
        return value.startsWith("x @Gamma plans ");
      });
      await poll(
        async () => (await state(panel)).caret === "x @Gamma plans ".length,
      );
      assert.equal((await state(panel)).value.slice(15), "@Beta notes  tail");
      const attached = (await cards(panel)).join("\n");
      assert.match(attached, /Gamma plans/);
      assert.match(attached, new RegExp(second));
    } finally {
      await session.close();
    }
  },
);

test(
  "an @ inside a word opens nothing, Escape closes the list, and a word that matches no tab shows no list",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startSession();
    try {
      await session.browser.open(session.url("/alpha"));
      const panel = await openPanel(session);
      await watchOptions(panel);

      await typeText(panel, "mail me@", COMPOSER);
      await typeText(panel, "x", COMPOSER);
      assert.equal((await state(panel)).combobox, "false");
      assert.equal(await panel.call(() => window.mostOptions), 0);

      await typeText(panel, " @al", COMPOSER);
      await poll(async () => (await titles(panel)).length === 1);
      await pressKey(panel, "Escape");
      await poll(async () => (await state(panel)).combobox === "false");
      assert.equal((await state(panel)).value, "mail me@x @al");

      await typeText(panel, "zzz", COMPOSER);
      await poll(async () => (await state(panel)).value.endsWith("@alzzz"));
      assert.equal((await state(panel)).combobox, "false");
    } finally {
      await session.close();
    }
  },
);
