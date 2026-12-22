import assert from "node:assert/strict";
import { test } from "node:test";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { getMessages } from "../src/shared/i18n.ts";
import { clickElement, typeText } from "./cdp-input.mjs";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { poll, settled } from "./chromium.mjs";

const t = getMessages("en-US");

function holdProviderStorage(page) {
  return page.call(() => {
    const area = chrome.storage.local;
    const get = area.get.bind(area);
    const set = area.set.bind(area);
    const held = { reads: [], writes: [] };
    const holding = {};
    Object.assign(window, { held, holding });
    area.get = (...args) => {
      const found = get(...args);
      if (!holding.reads || args[0] !== "provider") return found;
      return new Promise((resolve) => held.reads.push(() => resolve(found)));
    };
    area.set = (items) => {
      if (!holding.writes || !items.provider) return set(items);
      return new Promise((resolve) =>
        held.writes.push(() => resolve(set(items))),
      );
    };
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.provider?.newValue.other) window.changedElsewhere = true;
    });
  });
}

async function addProvider(page, name) {
  await clickElement(page, "button", { text: t.sidepanel.addProvider });
  await poll(() => page.call(() => !!document.querySelector("[cmdk-input]")));
  await typeText(page, name, "[cmdk-input]");
  await clickElement(page, '[role="option"]', { text: name });
  await poll(() => page.call(() => !document.querySelector("[cmdk-input]")));
}

test(
  "a provider added while an older read is still on its way stays",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: () => ({ language: "en-US" }),
    });
    const { options, extensionUrl } = session;
    const hold = (next) =>
      options.call((next) => void Object.assign(window.holding, next), next);
    const held = (kind, count) =>
      poll(() =>
        options.call(({ kind, count }) => window.held[kind].length === count, {
          kind,
          count,
        }),
      );
    const release = (kind) =>
      options.call((kind) => window.held[kind].shift()(), kind);
    const listed = (name) =>
      options.call(
        (name) =>
          [
            ...document.querySelectorAll(
              ".ui-accordion-item > .ui-accordion-header",
            ),
          ].some((header) => header.textContent.includes(name)),
        name,
      );
    try {
      const worker = await session.worker();
      await options.send("Page.navigate", {
        url: extensionUrl(`options.html${OPTIONS_HASH.providers}`),
      });
      await poll(() =>
        options.call(
          (label) =>
            [...document.querySelectorAll("button")].some((button) =>
              button.textContent.includes(label),
            ),
          t.sidepanel.addProvider,
        ),
      );
      await holdProviderStorage(options);

      await hold({ writes: true });
      await addProvider(options, "Groq");
      await held("writes", 1);
      await worker.call(() =>
        chrome.storage.local.set({
          provider: { other: { id: "other", type: "openai", models: [] } },
        }),
      );
      await poll(() => options.call(() => window.changedElsewhere));
      await hold({ writes: false, reads: true });
      await release("writes");
      await held("reads", 1);

      await addProvider(options, "OpenRouter");
      await held("reads", 2);
      await release("reads");
      await settled(options);
      assert.equal(await listed("OpenRouter"), true);

      await hold({ reads: false });
      await release("reads");
      await poll(() =>
        options.call(async () => {
          const { provider } = await chrome.storage.local.get("provider");
          return !!provider.openrouter && !!provider.groq;
        }),
      );
      assert.equal(await listed("OpenRouter"), true);
    } finally {
      await session.close();
    }
  },
);
