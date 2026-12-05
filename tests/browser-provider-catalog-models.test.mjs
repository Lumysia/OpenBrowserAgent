import assert from "node:assert/strict";
import { test } from "node:test";
import { getMessages } from "../src/shared/i18n.ts";
import { BROWSER_TEST_TIMEOUT, startExtension } from "./browser-harness.mjs";
import { poll } from "./chromium.mjs";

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
      assert.ok(model.contextLength > 100000);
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
