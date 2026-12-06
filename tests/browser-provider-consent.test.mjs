import assert from "node:assert/strict";
import { test } from "node:test";
import { providerConsentEnUS as TEXT } from "../src/shared/locales/provider-consent/en-US.ts";
import { displayEnUS } from "../src/shared/locales/display/en-US.ts";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { BROWSER_TEST_TIMEOUT, unchangedFor } from "./browser-harness.mjs";
import { typeText } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";
import {
  barState,
  clickInBar,
  resultText,
  selectText,
  startSmartBar,
} from "./smart-bar-page.mjs";

const REMOTE = "ai.consent.test";
const PAGE = `<!doctype html><title>Consent</title>
<style>body{font:16px/1.4 sans-serif;margin:20px}p{width:420px}</style>
<p id="text">The quick brown fox jumps over the lazy dog.</p>`;

test("provider consent", { timeout: BROWSER_TEST_TIMEOUT }, async (t) => {
  const session = await startSmartBar({
    pages: { "/page": PAGE },
    answer: async (_prompt, write) => write("Fixture answer."),
    smartBar: { enabled: true },
    args: [`--host-resolver-rules=MAP ${REMOTE} 127.0.0.1`],
  });
  const { browser, fixture, options, extensionUrl, url, setPreferences } =
    session;
  const port = new URL(fixture.baseUrl).port;
  const host = `${REMOTE}:${port}`;
  const remote = (extra = {}) => ({
    id: "remote",
    type: "openai",
    baseUrl: `http://${host}/v1`,
    models: [{ id: "remote:m", name: "m" }],
    ...extra,
  });
  const modelRequests = () =>
    fixture.requests.filter((request) => request.url.startsWith("/v1/")).length;
  const setProviders = async (provider) => {
    await options.call(
      (provider) => chrome.storage.local.set({ provider }),
      provider,
    );
    await setPreferences({ selectedModelId: "remote:m" });
  };
  const storedProvider = (id) =>
    options.call(
      async (id) => (await chrome.storage.local.get("provider")).provider[id],
      id,
    );
  try {
    const consentLine = () =>
      options.call(() => {
        const line = document.querySelector(".provider-consent-status");
        return line
          ? {
              text: line.querySelector(".provider-consent-summary").textContent,
              buttons: [...line.querySelectorAll("button")].map(
                (button) => button.textContent,
              ),
            }
          : undefined;
      });
    const press = (label) =>
      options.call(
        (label) =>
          [...document.querySelectorAll(".provider-consent-status button")]
            .find((button) => button.textContent === label)
            .click(),
        label,
      );

    await t.test(
      "settings: a line says where chats go, and typing the key agrees to it",
      async () => {
        await setProviders({ remote: remote() });
        await options.send("Page.navigate", {
          url: extensionUrl("options.html#/providers"),
        });
        await poll(() =>
          options.call(
            () =>
              !!document.querySelector(
                ".ui-accordion-trigger:has(.provider-summary)",
              ),
          ),
        );
        assert.ok(
          await options.call(
            (text) =>
              document
                .querySelector(".ui-accordion-trigger:has(.provider-summary)")
                .textContent.includes(text),
            TEXT.needsPermission,
          ),
        );
        await options.call(() =>
          document
            .querySelector(".ui-accordion-trigger:has(.provider-summary)")
            .click(),
        );
        const line = await poll(consentLine);
        assert.equal(line.text, TEXT.disclosure.replace("{host}", host));
        assert.deepEqual(line.buttons, []);
        assert.equal(
          await options.call(() => !!document.querySelector(".ui-checkbox")),
          false,
        );
        await typeText(options, "sk-remote", 'input[type="password"]');
        await poll(
          async () => (await storedProvider("remote"))?.apiKey === "sk-remote",
        );
        const saved = await poll(
          async () => (await storedProvider("remote"))?.consent,
        );
        assert.equal(saved.host, host);
        await poll(async () =>
          (await consentLine())?.buttons.includes(TEXT.withdraw),
        );
        const edges = await options.call(() => {
          const textEdge = (node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getBoundingClientRect().left;
          };
          const panel = document.querySelector(".provider-credentials-panel");
          return {
            field: panel.querySelector("input").getBoundingClientRect().left,
            withdraw: textEdge(
              panel.querySelector(".provider-consent-status > button"),
            ),
            advanced: textEdge(panel.querySelector(".ui-disclosure-trigger")),
          };
        });
        assert.ok(Math.abs(edges.withdraw - edges.field) < 1.5, "Withdraw");
        assert.ok(Math.abs(edges.advanced - edges.field) < 1.5, "Advanced");
      },
    );

    await t.test(
      "settings: withdrawing asks again, and Agree allows it again",
      async () => {
        await press(TEXT.withdraw);
        await poll(async () => !(await storedProvider("remote")).consent);
        assert.equal(
          (await storedProvider("remote")).apiKey,
          "sk-remote",
          "the key stays",
        );
        await poll(async () =>
          (await consentLine())?.buttons.includes(TEXT.allow),
        );
        await press(TEXT.allow);
        const again = await poll(
          async () => (await storedProvider("remote"))?.consent,
        );
        assert.equal(again.host, host);
        await press(TEXT.withdraw);
        await poll(async () => !(await storedProvider("remote")).consent);
      },
    );

    await t.test(
      "settings: a provider that arrived with a key and no permission waits for Agree, even when it changes under the open form",
      async () => {
        await setProviders({ remote: remote({ apiKey: "sk-synced" }) });
        await options.send("Page.navigate", {
          url: extensionUrl("options.html#/providers"),
        });
        await poll(() =>
          options.call(() => {
            const trigger = document.querySelector(".ui-accordion-trigger");
            if (!trigger) return false;
            if (trigger.closest("[data-state=open]")) return true;
            trigger.click();
            return false;
          }),
        );
        await poll(async () =>
          (await consentLine())?.buttons.includes(TEXT.allow),
        );
        await options.call(async () => {
          const { provider } = await chrome.storage.local.get("provider");
          await chrome.storage.local.set({
            provider: {
              ...provider,
              remote: { ...provider.remote, apiKey: "sk-synced-2" },
            },
          });
        });
        await poll(
          async () => (await storedProvider("remote")).apiKey === "sk-synced-2",
        );
        assert.equal(
          await unchangedFor(
            async () => (await storedProvider("remote")).consent,
          ),
          undefined,
        );
        assert.deepEqual((await consentLine()).buttons, [TEXT.allow]);
      },
    );

    const panel = await browser.open(extensionUrl("sidepanel.html"));
    const promptShown = () =>
      panel.call(() => !!document.querySelector(".provider-consent-prompt"));
    const answer = (label) =>
      panel.call(
        (label) =>
          [...document.querySelectorAll(".provider-consent-prompt button")]
            .find((button) => button.textContent === label)
            .click(),
        label,
      );
    const composerText = () =>
      panel.call(() => document.querySelector(".composer-box textarea").value);
    const ready = () =>
      poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );

    await t.test("side panel: asks before the first send", async () => {
      await setProviders({ remote: remote() });
      await panel.send("Page.reload");
      await ready();
      const before = modelRequests();
      await typeComposer(panel, "Hello there");
      await sendComposer(panel);
      await poll(promptShown);
      assert.ok(
        (
          await panel.call(
            () =>
              document.querySelector(".provider-consent-prompt").textContent,
          )
        ).includes(`is sent to ${host}.`),
      );
      assert.equal(
        await unchangedFor(modelRequests),
        before,
        "nothing is sent while asking",
      );
      await answer("Not now");
      await poll(async () => !(await promptShown()));
      assert.equal(
        await unchangedFor(modelRequests),
        before,
        "nothing is sent when declined",
      );
      assert.equal(await composerText(), "Hello there");
      assert.equal((await storedProvider("remote")).consent, undefined);

      await sendComposer(panel);
      await poll(promptShown);
      await answer("Agree");
      await poll(() => modelRequests() > before);
      assert.equal((await storedProvider("remote")).consent.host, host);
      await poll(() =>
        panel.call(() => document.body.textContent.includes("Fixture answer.")),
      );
    });

    await t.test("side panel: no question once allowed", async () => {
      await poll(() =>
        panel.call(() => !document.querySelector(".typing-indicator")),
      );
      const before = modelRequests();
      await typeComposer(panel, "Again");
      await sendComposer(panel);
      await poll(() => modelRequests() > before);
      assert.equal(await promptShown(), false);
    });

    await t.test("side panel: withdrawn permission asks again", async () => {
      await setProviders({
        remote: { ...(await storedProvider("remote")), consent: undefined },
      });
      await panel.send("Page.reload");
      await ready();
      const before = modelRequests();
      await typeComposer(panel, "Third");
      await sendComposer(panel);
      await poll(promptShown);
      await answer("Not now");
      assert.equal(await unchangedFor(modelRequests), before);
    });

    await t.test("side panel: a local provider never asks", async () => {
      await setProviders({
        remote: remote({ baseUrl: `${fixture.baseUrl}/v1` }),
      });
      await panel.send("Page.reload");
      await ready();
      const before = modelRequests();
      await typeComposer(panel, "Local");
      await sendComposer(panel);
      await poll(() => modelRequests() > before);
      assert.equal(await promptShown(), false);
    });

    await t.test("smart bar: asks in the bar, then runs", async () => {
      await setProviders({ remote: remote() });
      const page = await browser.open(url("/page"));
      const before = modelRequests();
      await selectText(page, "#text");
      await poll(async () => (await barState(page)) === "toolbar");
      await clickInBar(page, '[aria-label="Explain"]');
      await poll(async () =>
        (await resultText(page)).includes(`is sent to ${host}.`),
      );
      assert.equal(modelRequests(), before);
      await clickInBar(page, "button", "Agree");
      await poll(async () =>
        (await resultText(page)).includes("Fixture answer."),
      );
      assert.equal((await storedProvider("remote")).consent.host, host);
    });
  } finally {
    await session.close();
  }
});
