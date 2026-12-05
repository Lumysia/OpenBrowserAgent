import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { clickElement, typeText } from "./cdp-input.mjs";
import { launchExtension, poll } from "./chromium.mjs";

const t = getMessages("en-US");

test(
  "a catalog provider offers its models in Settings before anything is fetched",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      handle: (_request, response) => response.writeHead(404).end(),
    });
    const { fixture, options, extensionUrl } = session;
    try {
      await options.call((items) => chrome.storage.local.set(items), {
        language: "en-US",
        provider: {
          openai: {
            id: "openai",
            type: "openai",
            catalog: "openai",
            label: "OpenAI",
            apiKey: "sk-test",
            models: [],
          },
        },
      });
      await options.send("Page.navigate", {
        url: extensionUrl("options.html#/providers"),
      });
      await poll(() =>
        options.call(() => {
          const trigger = document.querySelector(".ui-accordion-trigger");
          if (!trigger || !document.body.textContent.includes("OpenAI"))
            return false;
          if (trigger.closest("[data-state=open]")) return true;
          trigger.click();
          return false;
        }),
      );
      await poll(() =>
        options.call(() => !!document.querySelector(".ui-combobox-trigger")),
      );
      await options.call(() =>
        document.querySelector(".ui-combobox-trigger").click(),
      );
      await poll(() =>
        options.call(() =>
          [...document.querySelectorAll("[cmdk-item]")].some((item) =>
            item.textContent.includes("GPT-4.1"),
          ),
        ),
      );
      await options.call(() =>
        [...document.querySelectorAll("[cmdk-item]")]
          .find((item) => item.textContent.trim() === "GPT-4.1")
          .click(),
      );
      await options.call((label) => {
        [...document.querySelectorAll("button")]
          .find((button) => button.textContent.trim() === label)
          .click();
      }, t.options.addSelected);
      const model = await poll(async () =>
        options.call(
          async () =>
            (await chrome.storage.local.get("provider")).provider.openai
              .models[0],
        ),
      );
      assert.equal(model.id, "openai:gpt-4.1");
      assert.equal(model.name, "gpt-4.1");
      assert.equal(model.contextLength, undefined);
      assert.equal(
        fixture.requests.length,
        0,
        "picking from the catalog sends nothing",
      );
    } finally {
      await session.close();
    }
  },
);

test(
  "setup lists a catalog provider's models before the connection is tested",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const browser = await launchExtension({ keepWelcome: true });
    try {
      const url = `chrome-extension://${browser.id}/options.html${OPTIONS_HASH.welcome}`;
      await poll(async () =>
        (await browser.targets()).some((target) => target.url === url),
      );
      const setup = await browser.attach((target) => target === url);
      await setup.send("Page.bringToFront");
      await setup.call(
        (key) => chrome.storage.local.set({ [key]: "en-US" }),
        STORAGE_KEYS.language,
      );
      await poll(
        async () =>
          (await setup.call(
            () => document.querySelector(".setup-step h1")?.textContent,
          )) === t.setup.pathTitle,
      );
      await clickElement(setup, ".ui-choice-card", { text: t.setup.pathNew });
      await poll(() =>
        setup
          .call(() => document.querySelector(".setup-step h1")?.textContent)
          .then((title) => title === t.setup.providerTitle),
      );
      await clickElement(
        setup,
        `[role="combobox"][aria-label="${t.options.providers}"]`,
      );
      await clickElement(setup, '[role="option"]', { text: "Anthropic" });
      await typeText(setup, "sk-ant-test", 'input[type="password"]');
      await clickElement(
        setup,
        `[role="combobox"][aria-label="${t.setup.model}"]`,
      );
      await clickElement(setup, '[role="option"]', { text: "Claude Haiku" });
      const model = await poll(() =>
        setup.call(async (key) => {
          const providers = (await chrome.storage.local.get(key))[key] || {};
          return Object.values(providers)[0]?.models?.[0];
        }, STORAGE_KEYS.provider),
      );
      assert.match(model.name, /^claude-haiku/);
      assert.equal(model.id.endsWith(`:${model.name}`), true);
    } finally {
      await browser.close();
    }
  },
);
