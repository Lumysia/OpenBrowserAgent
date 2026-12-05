import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  servePages,
  startExtension,
} from "./browser-harness.mjs";
import { pressKey, typeText } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const PAGES = {
  "/alpha": "<title>Alpha prices</title><p>Alpha</p>",
  "/beta": "<title>Beta notes</title><p>Beta</p>",
};
const COMPOSER = ".composer-box textarea";

const items = (panel) =>
  panel.call(() =>
    [...document.querySelectorAll("#mention-tab-picker [role=option]")].map(
      (item) => item.querySelector("strong").textContent,
    ),
  );
const value = (panel) =>
  panel.call((selector) => document.querySelector(selector).value, COMPOSER);
const cards = (panel) =>
  panel.call(() =>
    [...document.querySelectorAll(".context-card")].map((card) =>
      card.textContent.trim(),
    ),
  );

test(
  "@ lists the open tabs, narrows as you type, and a pick leaves the mention in the text and the tab as context",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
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
    try {
      await session.browser.open(session.url("/alpha"));
      await session.browser.open(session.url("/beta"));
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await poll(() =>
        panel.call((s) => !!document.querySelector(s), COMPOSER),
      );

      await typeText(panel, "compare @", COMPOSER);
      const all = await poll(async () => {
        const found = await items(panel);
        return found.length >= 2 ? found : undefined;
      });
      assert.ok(all.includes("Alpha prices") && all.includes("Beta notes"));

      await typeText(panel, "be", COMPOSER);
      await poll(async () => (await items(panel)).join() === "Beta notes");
      assert.equal(await value(panel), "compare @be");

      await pressKey(panel, "Enter");
      await poll(async () => (await value(panel)) === "compare @Beta notes ");
      assert.deepEqual(await items(panel), []);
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
  "an @ inside a word opens nothing, and Escape closes the list for that word",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      handle: (request, response) => servePages(PAGES, request, response),
      storage: (baseUrl) => ({
        language: "en-US",
        provider: { fixture: fixtureProvider(baseUrl) },
        preferences: { selectedModelId: "fixture:fixture" },
      }),
    });
    try {
      await session.browser.open(session.url("/alpha"));
      const panel = await session.browser.open(
        session.extensionUrl("sidepanel.html"),
      );
      await poll(() =>
        panel.call((s) => !!document.querySelector(s), COMPOSER),
      );
      await typeText(panel, "mail me@", COMPOSER);
      await new Promise((resolve) => setTimeout(resolve, 600));
      assert.deepEqual(await items(panel), []);

      await typeText(panel, " @al", COMPOSER);
      await poll(async () => (await items(panel)).length === 1);
      await pressKey(panel, "Escape");
      await poll(async () => (await items(panel)).length === 0);
      assert.equal(await value(panel), "mail me@ @al");
    } finally {
      await session.close();
    }
  },
);
