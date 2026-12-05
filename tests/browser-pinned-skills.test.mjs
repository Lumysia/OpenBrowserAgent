import assert from "node:assert/strict";
import { test } from "node:test";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { SMART_BAR_STREAM_PORT } from "../src/shared/smart-bar-protocol.ts";
import {
  createSkillPackage,
  replaceSkillEntryFile,
} from "../src/shared/skills.ts";
import { BROWSER_TEST_TIMEOUT, setPreferences } from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";
import {
  barState,
  clickInBar,
  inSmartBar,
  resultText,
  selectText,
  startSmartBar,
} from "./smart-bar-page.mjs";

const PAGE = `<!doctype html><title>Pins</title>
<style>body{font:16px/1.4 sans-serif;margin:20px}p{width:420px}</style>
<p id="text">The quick brown fox jumps over the lazy dog.</p>`;

const skill = createSkillPackage({
  name: "reply-kindly",
  description: "Writes a kind reply to selected text.",
  instruction: "# Reply kindly\n\nWrite a kind two-line reply to the text.\n",
});

const modelCalls = (session) =>
  session.fixture.requests.filter((request) =>
    JSON.stringify(request.body).includes("<text>"),
  );

test("pinned skills", { timeout: BROWSER_TEST_TIMEOUT }, async (t) => {
  const session = await startSmartBar({
    pages: { "/page": PAGE },
    answer: async (_prompt, write) => write("Kind reply from the fixture."),
    smartBar: { enabled: true },
  });
  const { browser, options, extensionUrl, url } = session;
  try {
    await options.call(
      ({ key, value }) => chrome.storage.local.set({ [key]: value }),
      { key: STORAGE_KEYS.skills, value: [skill] },
    );
    await setPreferences(options, {
      pinnedSkills: {
        smartBar: ["explain", "reply-kindly"],
        smartBarEdit: [],
        contextMenu: [],
        suggestions: ["reply-kindly"],
      },
    });
    const page = await browser.open(url("/page"));

    await t.test(
      "a pinned skill of yours is a button that runs it",
      async () => {
        await poll(async () => {
          await selectText(page, "#text");
          return (await barState(page)) === "toolbar";
        });
        assert.deepEqual(
          await inSmartBar(page, (root) =>
            [...root.querySelectorAll('[role="toolbar"] button')]
              .map((button) => button.ariaLabel)
              .filter((label) => label !== "Smart bar options"),
          ),
          [
            "Ask in side panel",
            "Explain",
            "reply-kindly",
            "Translate",
            "AI search",
            "Copy",
          ],
        );
        const before = modelCalls(session).length;
        await clickInBar(page, '[aria-label="reply-kindly"]');
        await poll(async () =>
          (await resultText(page)).includes("Kind reply from the fixture."),
        );
        const [request] = modelCalls(session).slice(before);
        const body = JSON.stringify(request.body);
        assert.match(body, /<skill name=\\"reply-kindly\\">/);
        assert.match(body, /Write a kind two-line reply to the text\./);
        assert.match(body, /The quick brown fox jumps over the lazy dog\./);
      },
    );

    await t.test(
      "a skill that is not pinned is refused, whoever asks",
      async () => {
        const before = modelCalls(session).length;
        const events = await options.call(
          ({ port, request }) =>
            new Promise((resolve) => {
              const connection = chrome.runtime.connect({ name: port });
              const seen = [];
              connection.onMessage.addListener((event) => {
                seen.push(event.type);
                if (event.type === "error" || event.type === "done")
                  resolve(seen);
              });
              connection.postMessage(request);
            }),
          {
            port: SMART_BAR_STREAM_PORT,
            request: {
              type: "run",
              action: "skill:fill-form",
              text: "anything",
            },
          },
        );
        assert.deepEqual(events, ["error"]);
        assert.equal(modelCalls(session).length, before);
      },
    );

    await t.test(
      "an empty chat offers the pinned skill as a button",
      async () => {
        const panel = await browser.open(extensionUrl("sidepanel.html"));
        const before = modelCalls(session).length;
        const label = await poll(() =>
          panel.call(
            () =>
              document.querySelector(".chat-suggestions button")?.textContent,
          ),
        );
        assert.equal(label, "reply-kindly");
        await clickElement(panel, ".chat-suggestions button");
        const request = await poll(() =>
          session.fixture.requests
            .slice(before)
            .find((item) =>
              JSON.stringify(item.body).includes("<request_instructions>"),
            ),
        );
        const body = JSON.stringify(request.body);
        assert.match(body, /<skill name=\\"reply-kindly\\">/);
        assert.match(body, /Use the \\"reply-kindly\\" skill on the page/);
      },
    );

    await t.test("Settings pin and unpin skills on the smart bar", async () => {
      await options.send("Page.navigate", {
        url: extensionUrl(`options.html${OPTIONS_HASH.smartBar}`),
      });
      const chips = () =>
        options.call(() =>
          [...document.querySelectorAll(".settings-chip-label")].map(
            (chip) => chip.textContent,
          ),
        );
      await poll(async () => (await chips()).includes("reply-kindly"));
      await clickElement(options, 'button[aria-label="Unpin Explain"]');
      await poll(async () => !(await chips()).includes("Explain"));
      const pinned = () =>
        options.call(
          async (key) =>
            (await chrome.storage.local.get(key))[key].pinnedSkills.smartBar,
          STORAGE_KEYS.preferences,
        );
      await poll(async () => (await pinned()).join() === "reply-kindly");
    });
  } finally {
    await session.close();
  }
});
